# Residential Load-Bearing Wall Calculator

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![GitHub stars](https://img.shields.io/github/stars/yourusername/residential-calculators.svg?style=social)](https://github.com/yourusername/residential-calculators/stargazers)

A simple, web-based tool to estimate stud requirements for residential load-bearing walls based on the International Residential Code (IRC) 2021 and National Design Specification (NDS) for Wood Construction 2018. This calculator helps users determine the minimum stud size needed for given wall height, supported load, stud spacing, wood species, wind pressure, bracing and wall plate conditions.

**Note:** This is an estimation tool for educational purposes. Always consult a licensed structural engineer for actual designs. Out-of-plane wind is checked when a pressure is entered; in-plane lateral forces (wind, seismic) require separate verification.

## Features

- **Input Parameters:**
  - Wall height (ft)
  - Supported load (pounds per linear foot, plf)
  - Stud spacing (12", 16", or 24" on center)
  - Wood species and grade (e.g., Douglas Fir-Larch No. 2)
  - Out-of-plane wind pressure (ASD level; 0 for interior walls)
  - Gravity load duration factor C_D
  - Weak-axis bracing (sheathed or unbraced)
  - Plate species and plate bearing factor C_b

- **Outputs:**
  - Smallest adequate stud size (2x4 to 2x10) with the governing demand/capacity ratio and status
  - Utilization of every stud size
  - Calculation breakdown: column check, combined wind check, plate bearing check
  - Warning for heights above 10 ft (outside typical IRC prescriptive limits)

- **Reference Table:** Dynamic capacity table for quick lookups at 10ft height (lesser of stud and plate bearing capacity).
- **Responsive Design:** Works on desktop and mobile.
- **No Dependencies:** Pure HTML, CSS, and JavaScript—runs in any modern browser.

## Demo

You can try the calculator live [here](https://oasisengineering.com/res-wood-wall-bearing-calculator/).

## Installation

No installation required! This is a static web page.

1. Clone the repository:
2. Open `index.html` in your web browser.

Alternatively, download the ZIP and open the HTML file directly.

## Usage

1. Enter the wall height and supported load, and select spacing, species, load duration, bracing and plate options. Enter a wind pressure for exterior walls.
2. Click **Calculate** to view results.
3. For heights over 10ft, a warning advises that engineered review may be required; heights over 20ft are out of scope.
4. Use the **Reset** button to clear inputs.

### Example

- Wall Height: 10 ft
- Supported Load: 1000 plf
- Stud Spacing: 16"
- Wood Species: Douglas Fir-Larch No. 2
- Wind: 0 psf, sheathed, C_D = 1.0

**Result:** 2x4, governing D/C 0.67 (column check), status PASS.

## Technical Details

- **Calculations (v4.1):** NDS 2018 ASD. Axial compression with the column stability factor C_P (NDS 3.7); stud bearing on the wall plates, compression perpendicular to grain (NDS 3.10.2, C_b per 3.10.4 as selected); and, when a wind pressure is entered, combined bending and axial compression at C_D = 1.6 (NDS 3.9.2). Sheathed walls use C_L = 1.0 and C_r = 1.15; unbraced studs use C_L per NDS 3.3.3, C_r = 1.0 and Eq. 3.9-4.
- **Prescriptive Check:** None. The tool does not look up IRC Table R602.3(5); it only warns above 10 ft.
- **Limitations:** Does not account for eccentric loads, shear, deflection, connections or in-plane lateral forces. For complex scenarios, use professional software.
- **Tests:** `node --test tests/wall.regression.test.js` (tested with Node 22; no packages to install).

## Contributing

Contributions are welcome! Please fork the repo and submit a pull request.

1. Fork the project.
2. Create a feature branch (`git checkout -b feature/AmazingFeature`).
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`).
4. Push to the branch (`git push origin feature/AmazingFeature`).
5. Open a pull request.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This tool provides estimates only and is not a substitute for professional engineering advice. Calculations are based on simplified assumptions from IRC 2021 and NDS 2018. Verify all designs with a licensed structural engineer to ensure compliance with local codes and site-specific conditions. Oasis Engineering assumes no liability for any use of this tool or for any errors, omissions, or damages arising from its use.

## Acknowledgments

- Inspired by HUD and IRC guidelines for residential construction.
- Wood properties sourced from NDS 2018 Supplement.

If you find this useful, star the repo! ⭐
