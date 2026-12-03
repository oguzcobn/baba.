# HUMAN. — Asset Licenses & Attribution Ledger

Last Updated: 2026-12-03

This ledger tracks every eligible third-party 3D asset, environment map, and library approved for the HUMAN. engine, along with rejected assets that must NEVER be bundled into public builds.

---

## Approved / Eligible Assets

### 1. Epic Games MetaHuman (UE 5.6–5.8) & OpenRigLogic
- **Official Source**: https://www.metahuman.com/ | https://www.metahuman.com/license | https://github.com/EpicGames/openriglogic
- **License**:
  - Character assets: Unreal Engine EULA (free under $1M USD gross revenue; permitted for use in any engine/renderer including WebGL/WebGPU as of UE 5.6+).
  - OpenRigLogic & DNA Libraries: MIT License.
- **Acquisition**: Requires manual download/export via Epic Games account (Unreal Engine 5.6+ / MetaHuman Creator).
- **Attribution**: Preserve Epic Games EULA notices and MIT copyright notice for OpenRigLogic where used.

### 2. Digital Reality Lab — HSRD-100 (HumanScanRepository)
- **Official Source**: https://huggingface.co/datasets/digitalrealitylab/HSRD-100
- **License**: Creative Commons Attribution 4.0 International (CC BY 4.0)
- **Public Web & Commercial Distribution**: Permitted with attribution.
- **Ethical Restriction**: Strictly prohibited for biometric identification or surveillance.
- **Required Attribution**:
  > Digital Reality Lab (2025). *HSRD-100: 100 High-Quality 3D Human Scans Dataset*. Licensed under CC BY 4.0. https://huggingface.co/datasets/digitalrealitylab/HSRD-100

### 3. USC ICT-FaceKit (MIT Tier Only)
- **Official Source**: https://github.com/USC-ICT/ICT-FaceKit
- **License**: MIT License (strictly limited to the MIT-licensed neutral mesh and 53 ARKit-named expression shapes; the separate USC-restricted identity model tier is EXCLUDED).
- **Public Web & Commercial Distribution**: Permitted with MIT license & copyright notice preserved.
- **Required Attribution**:
  > ICT-FaceKit (Neutral Mesh & 53 Expression Shapes) by USC Institute for Creative Technologies, licensed under the MIT License. https://github.com/USC-ICT/ICT-FaceKit

### 4. Infinite, 3D Head Scan (Lee Perry-Smith)
- **Official Source**: https://github.com/keijiro/InfiniteScan | https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/LeePerrySmith
- **License**: Creative Commons Attribution 3.0 Unported (CC BY 3.0)
- **Public Web & Commercial Distribution**: Permitted with attribution.
- **Required Attribution**:
  > "Infinite, 3D Head Scan" by Lee Perry-Smith (Infinite-Realities, http://www.ir-ltd.net/), licensed under CC BY 3.0.

### 5. Studio HDRI Environments (Planned — Poly Haven)
- **Official Source**: https://polyhaven.com/hdris
- **License**: CC0 1.0 Universal (Public Domain)
- **Public Web & Commercial Distribution**: Permitted without restriction.

---

## Rejected Assets (DO NOT BUNDLE FOR PUBLIC WEB DISTRIBUTION)

| Asset | Source | License | Rejection Reason |
|---|---|---|---|
| 3D Scan Store / Ten24 Free Male & Female Heads | https://www.3dscanstore.com/blog/Free-3D-Head-Model | Personal / Non-Commercial / Internal Studio Testing Only | Prohibits public/commercial web application distribution without paid commercial license |
| Digital Emily 2 (Wikihuman) | https://vgl.ict.usc.edu/research/DigitalEmily2/ | Non-Commercial Research / Personal Use Only | Prohibits commercial/public app distribution |
| Eisko Louise | https://eisko.com/louise/ | CC BY-NC-ND 4.0 | Prohibits commercial use, derivatives/modifications, and redistribution |
| USC ICT-FaceKit Full Identity Model Tier | https://github.com/USC-ICT/ICT-FaceKit | USC-specific non-commercial license | Restricted tier; only the MIT-licensed neutral + 53 expression tier is eligible |
