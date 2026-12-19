'use strict';
/*
 * Regression tests for the load-bearing wall calculator (Review 09).
 *
 *   node --test tests/wall.regression.test.js                 runs against index.html
 *   WALL_HTML=/path/to/file.html node --test tests/wall.regression.test.js     runs against another copy
 *
 * No dependencies. The page's own unmodified scripts run through tests/helpers/page.js; each test fills the
 * form, presses Calculate and reads the verdict the page displays. Expected values come from the NDS 2018
 * formulas written out independently in this file (pounds / inches / psi) and from anchors computed
 * separately in Python for Review 09. fetch() is stubbed, so the public usage counter is never called.
 */
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadPage } = require('./helpers/page.js');

const HTML = process.env.WALL_HTML || path.join(__dirname, '..', 'index.html');

/* ------------------------------------------------------------------ helpers */

const IDS = { height: 'wallHeight', load: 'supportedLoad', wind: 'windLoad', spacing: 'studSpacing', species: 'woodSpecies',
  CD: 'loadDuration', braced: 'isBraced', plate: 'plateSpecies', plateCb: 'plateCb' };

function run(inp) {
  const p = loadPage(HTML);
  for (const k of Object.keys(inp)) p.set(IDS[k], inp[k]);
  p.el('calcBtn').click();
  const exp = p.run('currentExportData');
  return {
    p, rec: exp ? exp.rec : null,
    title: p.text('verdictTitle'), subtitle: p.text('verdictSubtitle'), status: p.text('mStatus'),
    size: p.text('mRecommended'), dc: p.text('mInteraction'), error: p.text('errorText'),
    alerts: p.plain('alertsContainer'), breakdown: p.plain('breakdownContent'),
    all: () => p.run('SIZES').map(s => p.run('calcStud')(s, inp.species || 'DFL2', parseFloat(inp.height), parseFloat(inp.CD || '1.0'),
      (inp.braced || 'yes') === 'yes', parseFloat(inp.load) * parseInt(inp.spacing || '16', 10) / 12, parseFloat(inp.wind || '0'),
      parseInt(inp.spacing || '16', 10), { plateKey: (inp.plate && inp.plate !== 'same') ? inp.plate : (inp.species || 'DFL2'), Cb: parseFloat(inp.plateCb || '1.0') }))
  };
}

/* Independent NDS 2018 reference (No. 2 grade values read from Supplement Tables 4A / 4B in Review 09). */
const REF = {
  DFL2: { Fc: 1350, Fb: 900, Emin: 580000, Fcp: 625, cf: true },
  HF2: { Fc: 1300, Fb: 850, Emin: 470000, Fcp: 405, cf: true },
  SPF2: { Fc: 1150, Fb: 875, Emin: 510000, Fcp: 425, cf: true },
  SP2: { Fc: { '2x4': 1450, '2x6': 1400, '2x8': 1350, '2x10': 1300 }, Fb: { '2x4': 1100, '2x6': 1000, '2x8': 925, '2x10': 800 }, Emin: 510000, Fcp: 565, cf: false }
};
const DEPTH = { '2x4': 3.5, '2x6': 5.5, '2x8': 7.25, '2x10': 9.25 };
const CF_C = { '2x4': 1.15, '2x6': 1.10, '2x8': 1.05, '2x10': 1.00 };
const CF_B = { '2x4': 1.50, '2x6': 1.30, '2x8': 1.20, '2x10': 1.10 };

function cp(FcStar, FcE) {                                   // NDS Eq. 3.7-1, c = 0.8
  const r = FcE / FcStar, t = (1 + r) / 1.6;
  return t - Math.sqrt(t * t - r / 0.8);
}
function reference(size, key, hFt, CD, braced, P, wind, spacing, plateKey, Cb) {
  const sp = REF[key], d = DEPTH[size], b = 1.5, A = b * d, S = b * d * d / 6;
  const Fc = typeof sp.Fc === 'object' ? sp.Fc[size] : sp.Fc, Fb = typeof sp.Fb === 'object' ? sp.Fb[size] : sp.Fb;
  const cfc = sp.cf ? CF_C[size] : 1, cfb = sp.cf ? CF_B[size] : 1;
  const le = hFt * 12, sl1 = le / d, sl2 = braced ? 0 : le / b, sl = Math.max(sl1, sl2);
  const fc = P / A, FcE = 0.822 * sp.Emin / (sl * sl);
  const out = { fc, slOK: sl <= 50 };
  const FcA = Fc * CD * cfc;
  out.FcPrimeA = FcA * cp(FcA, FcE);
  out.A = out.slOK ? fc / out.FcPrimeA : Infinity;
  out.plate = fc / (REF[plateKey || key].Fcp * (Cb === 1.25 ? (1.5 + 0.375) / 1.5 : 1));
  out.B = null;
  if (wind > 0) {
    const FcB = Fc * 1.6 * cfc, FcPrimeB = FcB * cp(FcB, FcE);
    const fb = (wind * spacing / 12 * hFt * hFt / 8 * 12) / S;
    let Cr = 1.15, CL = 1, FbE = Infinity;
    if (!braced) {
      Cr = 1;
      const leb = le / d < 7 ? 2.06 * le : 1.63 * le + 3 * d;          // Table 3.3.3, uniform load
      const RB2 = leb * d / (b * b);
      FbE = 1.20 * sp.Emin / RB2;
      const q = FbE / (Fb * 1.6 * cfb), t = (1 + q) / 1.9;
      CL = t - Math.sqrt(t * t - q / 0.95);                            // Eq. 3.3-6
    }
    const FbPrime = Fb * 1.6 * cfb * Cr * CL, FcE1 = 0.822 * sp.Emin / (sl1 * sl1);
    out.CL = CL; out.Cr = Cr; out.FbPrime = FbPrime;
    out.eq393 = (!out.slOK || fc >= FcE1) ? Infinity : Math.pow(fc / FcPrimeB, 2) + fb / (FbPrime * (1 - fc / FcE1));
    out.eq394 = braced ? null : fc / (0.822 * sp.Emin / (sl2 * sl2)) + Math.pow(fb / FbE, 2);
    out.B = Math.max(out.eq393, out.eq394 === null ? 0 : out.eq394);
  }
  out.util = Math.max(out.A, out.B === null ? 0 : out.B, out.plate);
  out.ok = out.slOK && out.util <= 1;
  return out;
}
const near = (a, e, tol, msg) => assert.ok(Math.abs(a - e) <= tol * Math.max(1, Math.abs(e)), `${msg}: got ${a}, expected ${e}`);

/* ------------------------------------------------------------------ 1. plate bearing (NDS 3.10.2) */

const W1 = { height: '8', load: '4000', wind: '0', spacing: '16', species: 'SPF2', CD: '1.0', braced: 'yes' };

test('plate bearing: a stud size is not reported Adequate when the wall plate is overstressed (SPF, 8 ft, 4,000 plf, 16 in.)', () => {
  const r = run(W1);
  // 5,333 lb on a 2x6 (8.25 sq in) is 646 psi on an SPF plate rated 425 psi: D/C 1.52 (1.22 even with Cb = 1.25)
  assert.notEqual(r.size, '2x6', '2x6 passes the column check (0.71) but crushes the plate');
  assert.equal(r.size, '2x10');
  assert.equal(r.status, 'PASS');
  const by = Object.fromEntries(r.all().map(x => [x.size, x]));
  near(by['2x6'].axialDCR, 0.710521, 1e-5, '2x6 column D/C');
  near(by['2x6'].plateDCR, 1.521093, 1e-5, '2x6 plate D/C, Cb = 1.0');
  near(by['2x10'].plateDCR, 0.904434, 1e-5, '2x10 plate D/C, Cb = 1.0');
  assert.equal(by['2x6'].passes, false);
  assert.match(r.subtitle, /plate/i);
});

test('plate bearing: Cb = 1.25 (NDS 3.10.4) and the plate species are honoured', () => {
  const cb = run(Object.assign({ plateCb: '1.25' }, W1));
  assert.equal(cb.size, '2x8');
  near(Object.fromEntries(cb.all().map(x => [x.size, x]))['2x8'].plateDCR, 0.923146, 1e-5, '2x8 plate D/C, Cb = 1.25');
  const dfl = run(Object.assign({ plate: 'DFL2' }, W1));
  assert.equal(dfl.size, '2x8');
  near(Object.fromEntries(dfl.all().map(x => [x.size, x]))['2x8'].plateDCR, 0.784674, 1e-5, '2x8 on DF-L plate, Cb = 1.0');
});

test('plate bearing: Fc-perp values are the NDS 2018 Supplement values and carry no load duration factor', () => {
  const p = loadPage(HTML);
  const S = p.run('SPECIES');
  assert.deepEqual([S.DFL2.Fc_perp, S.SP2.Fc_perp, S.HF2.Fc_perp, S.SPF2.Fc_perp], [625, 565, 405, 425]);
  const f = p.run('calcStud');
  const a = f('2x6', 'SPF2', 8, 0.9, true, 3000, 0, 16), b = f('2x6', 'SPF2', 8, 1.25, true, 3000, 0, 16);
  assert.equal(a.plateDCR, b.plateDCR, 'plate D/C must not change with the gravity C_D');
  near(a.plateDCR, (3000 / 8.25) / 425, 1e-12, 'plate D/C = (P/A)/Fc-perp');
});

test('reference capacity table is limited by plate bearing', () => {
  const p = loadPage(HTML);                       // DF-L, plates same species, Cb = 1.0
  const cells = p.el('refTableBody').innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(cells, /2x4 1,999 1,499 1,000/, '2x4: column governs (unchanged)');
  assert.match(cells, /2x6 5,156 3,867 2,578/, '2x6: plate governs (column alone would be 5,002 at 16 in.)');
  assert.match(cells, /2x10 8,672 6,504 4,336/, '2x10: plate governs (column alone would be 12,291 at 16 in.)');
});

/* ------------------------------------------------------------------ 2. unbraced studs with wind */

const W2 = { height: '6', load: '250', wind: '50', spacing: '24', species: 'DFL2', CD: '1.0', braced: 'no' };

test('unbraced + wind: bending uses CL per NDS 3.3.3, Cr = 1.0 and Eq. 3.9-4 (DF-L, 6 ft, 250 plf, 24 in., 50 psf)', () => {
  const r = run(W2);
  const by = Object.fromEntries(r.all().map(x => [x.size, x]));
  near(by['2x4'].CL, 0.935972, 1e-5, '2x4 CL');
  assert.equal(by['2x4'].Cr, 1.0);
  near(by['2x4'].FbPrime, 2021.698, 1e-5, "2x4 F'b (was 2,484 with CL = 1.0 and Cr = 1.15)");
  near(by['2x4'].combinedDCR, 1.172158, 1e-5, '2x4 Eq. 3.9-3');
  near(by['2x4'].eq394, 0.714146, 1e-5, '2x4 Eq. 3.9-4');
  assert.equal(by['2x4'].passes, false, '2x4 was reported Adequate at 0.995');
  assert.equal(r.size, '2x6');
  near(parseFloat(r.dc), 0.54, 0.01, 'displayed governing D/C');
});

/* ------------------------------------------------------------------ 3. agreement with the independent reference */

test('every stud size agrees with the independent NDS reference over braced/unbraced, wind, spacing, C_D and plate options', () => {
  const p = loadPage(HTML);
  const f = p.run('calcStud');
  let n = 0;
  for (const key of ['DFL2', 'SP2', 'HF2', 'SPF2']) for (const h of [4, 6, 8, 9, 10, 12, 16]) for (const braced of [true, false])
    for (const wind of [0, 15, 40]) for (const spacing of [12, 16, 24]) for (const CD of [0.9, 1.0, 1.15]) for (const plf of [200, 900, 2500])
      for (const Cb of [1.0, 1.25]) for (const size of ['2x4', '2x6', '2x8', '2x10']) {
        const P = plf * spacing / 12;
        const t = f(size, key, h, CD, braced, P, wind, spacing, { plateKey: key, Cb });
        const e = reference(size, key, h, CD, braced, P, wind, spacing, key, Cb);
        n++;
        const where = `${size} ${key} h=${h} braced=${braced} wind=${wind} s=${spacing} CD=${CD} plf=${plf} Cb=${Cb}`;
        assert.equal(t.slendernessOK, e.slOK, where + ' slenderness');
        assert.equal(t.passes, e.ok, where + ' verdict');
        if (!e.slOK) continue;
        near(t.axialDCR, e.A, 1e-9, where + ' Case A');
        near(t.plateDCR, e.plate, 1e-9, where + ' plate');
        // 5e-6: the page's STUDS table carries S rounded to four decimals (13.1406, 21.3906), which moves fb by 2e-6
        if (wind > 0 && isFinite(e.B)) near(t.combinedDCR, e.B, 5e-6, where + ' Case B');
        if (wind > 0 && !isFinite(e.B)) assert.equal(t.combinedDCR, Infinity, where + ' Case B invalid');
        near(t.utilization === Infinity ? 1e99 : t.utilization, e.util === Infinity ? 1e99 : e.util, 5e-6, where + ' governing');
      }
  assert.equal(n, 4 * 7 * 2 * 3 * 3 * 3 * 3 * 2 * 4);
});

/* ------------------------------------------------------------------ 4. controls (unchanged behaviour) */

test('control: README example (10 ft, 1,000 plf, 16 in., DF-L No. 2, sheathed, no wind) is a 2x4 at D/C 0.67', () => {
  const r = run({ height: '10', load: '1000', wind: '0', spacing: '16', species: 'DFL2', CD: '1.0', braced: 'yes' });
  assert.equal(r.size, '2x4');
  assert.equal(r.status, 'PASS');
  assert.equal(r.dc, '0.67');
  near(r.rec.FcPrimeA, 380.821931, 1e-8, "F'c");
  near(r.rec.axialDCR, 0.666895, 1e-5, 'Case A D/C');
  assert.match(r.title, /2x4 Douglas Fir-Larch/);
});

test('control: sheathed wall with wind keeps CL = 1.0, Cr = 1.15 and Eq. 3.9-3 (10 ft, 800 plf, 16 in., 20 psf)', () => {
  const r = run({ height: '10', load: '800', wind: '20', spacing: '16', species: 'DFL2', CD: '1.0', braced: 'yes' });
  const by = Object.fromEntries(r.all().map(x => [x.size, x]));
  near(by['2x4'].combinedDCR, 1.323688, 1e-5, '2x4 Case B');
  near(by['2x6'].combinedDCR, 0.303039, 1e-5, '2x6 Case B');
  near(by['2x6'].FbPrime, 2152.8, 1e-9, "2x6 F'b");
  assert.equal(r.size, '2x6');
});

test('control: stud spacing scales the axial load and the wind load per stud', () => {
  const a = run({ height: '9', load: '1200', wind: '15', spacing: '12', species: 'SPF2', CD: '1.15', braced: 'yes' });
  const b = run({ height: '9', load: '1200', wind: '15', spacing: '24', species: 'SPF2', CD: '1.15', braced: 'yes' });
  assert.equal(a.size, '2x4');
  assert.equal(b.size, '2x6');
  near(b.all()[1].fc, 2 * a.all()[1].fc, 1e-12, 'fc doubles from 12 in. to 24 in.');
  near(b.all()[1].fb, 2 * a.all()[1].fb, 1e-12, 'fb doubles from 12 in. to 24 in.');
  near(a.all()[0].combinedDCR, 0.809298, 1e-5, '2x4 @ 12 in. Case B');
});

test('control: weak-axis slenderness limit le/d <= 50 (NDS 3.7.1.4) for unbraced studs', () => {
  const ok = run({ height: '6', load: '400', wind: '0', spacing: '16', species: 'SP2', CD: '1.0', braced: 'no' });   // 72/1.5 = 48
  assert.equal(ok.size, '2x4'); assert.equal(ok.status, 'PASS');
  near(ok.rec.axialDCR, 0.573845, 1e-5, 'Case A');
  const bad = run({ height: '7', load: '100', wind: '0', spacing: '16', species: 'SP2', CD: '1.0', braced: 'no' }); // 84/1.5 = 56
  assert.equal(bad.status, 'FAIL');
  assert.match(bad.title, /Requirements Not Met/);
});

test('control: near-critical axial load (2x4 DF-L, 10 ft, 16 in.: capacity 1,499.5 plf; FcE1 reached at 1,597.0 plf)', () => {
  const base = { height: '10', wind: '0', spacing: '16', species: 'DFL2', CD: '1.0', braced: 'yes' };
  assert.equal(run(Object.assign({ load: '1499' }, base)).size, '2x4');
  assert.equal(run(Object.assign({ load: '1500' }, base)).size, '2x6');
  const below = run(Object.assign({}, base, { load: '1597', wind: '1' })).all()[0];
  const above = run(Object.assign({}, base, { load: '1598', wind: '1' })).all()[0];
  assert.equal(below.passes, false);
  assert.equal(above.combinedDCR, Infinity, 'fc >= FcE1: the amplified bending term is invalid, not negative');
  assert.equal(above.passes, false);
});

test('control: zero wind runs the gravity case only; a negligible wind does not change the selection', () => {
  const z = run({ height: '10', load: '1000', wind: '0', spacing: '16', species: 'DFL2', CD: '1.0', braced: 'yes' });
  const t = run({ height: '10', load: '1000', wind: '0.01', spacing: '16', species: 'DFL2', CD: '1.0', braced: 'yes' });
  assert.equal(z.rec.hasWind, false);
  assert.equal(t.rec.hasWind, true);
  assert.equal(z.size, t.size);
  near(t.rec.utilization, z.rec.utilization, 1e-12, 'governing D/C');
});

test('input validation still rejects empty, negative and out-of-scope values', () => {
  assert.match(run({ height: '', load: '500' }).error, /positive wall height/);
  assert.match(run({ height: '25', load: '500' }).error, /above 20 ft/);
  assert.match(run({ height: '9', load: '-1' }).error, /non-negative axial/);
  assert.match(run({ height: '9', load: '0', wind: '0' }).error, /both zero/);
});

test('tests never reach the network: the usage counter call is intercepted', () => {
  const r = run({ height: '10', load: '1000' });
  assert.ok(r.p.log.fetches.length >= 1, 'the page tries to call its usage counter');
  assert.ok(r.p.log.fetches.every(u => /^https:\/\/api\.counterapi\.dev\//.test(u)), 'only the counter endpoint is requested: ' + r.p.log.fetches.join(', '));
});
