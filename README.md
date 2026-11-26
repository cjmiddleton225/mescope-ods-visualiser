# ME'scope ODS & FRF Visualiser

A lightweight, zero-dependency, 100% client-side web application for visualising and animating **ME'scope** structural geometry, **Frequency Response Functions (FRFs)**, and **Operating Deflection Shapes (ODS)** directly in the browser.

**Live App (GitHub Pages):** [https://cjmiddleton225.github.io/mescope-ods-visualiser/](https://cjmiddleton225.github.io/mescope-ods-visualiser/)

> All parsing, plotting, animation, smoothing, and export run entirely inside your browser — your measurement files never leave your computer.

---

## Features

### 1. Interactive 3D Structure Animation
- Loads ME'scope Spreadsheet Structure exports (`"ME'scope Spreadsheet Structure"` `.TXT`).
- Smooth 3D navigation: **Left-drag** to orbit/rotate, **Right-drag / Shift-drag** to pan, **Scroll wheel** to zoom, plus `Iso`, `Top`, `Front`, `Side` presets and `Perspective` / `Orthographic` projection toggle.
- Play/pause (`Space`), phase scrubbing (`0°–360°`), speed and scale sliders, auto-normalization, undeformed ghost wireframe, displacement vectors, and click-to-inspect DOF highlighting.
- Color modes: **Instant Displacement**, **Peak Magnitude**, **Phase (°)**, and **Reference Zone**.
- Optional **Fill Unmeas** visual interpolation for unmeasured wireframe vertices (display only; does not modify exported DOFs).

### 2. Interactive FRF Spectrum Plotter
- Loads ME'scope Spreadsheet Data Block exports (`"MEscope Spreadsheet Data Block"` `.TXT`, Magnitude & Phase).
- Plots **RMS**, **Max Envelope**, **Mean**, optional sampled DOF cloud, and any selected individual DOF trace.
- Independent **Linear / Log** scale toggles and editable **Min / Max** axis limits for both X and Y axes, plus `Auto` fit, quick zoom buttons, and scroll-wheel X-zoom.
- Automatically adapts frequency and amplitude units from the loaded file.

### 3. Single-Line & Frequency-Band ODS Animation
- **Single Line mode**: Click/drag on the FRF (or press `←` / `→`) to animate any individual frequency bin.
- **Freq Band mode**: Drag across the FRF to select a band, drag its edges to resize, or drag the interior to shift it.
- **Band Amplitude Sum**:
  - **Complex Sum ($\sum Z_i$)** — coherent vector sum across the band (default)
  - **Magnitude Sum ($\sum |Z_i|$, Peak $\phi$)** — scalar peak sum with peak-bin phase
  - **RSS Energy ($\sqrt{\sum |Z_i|^2}$)** — root-sum-square amplitude
- **Band Representative Frequency** (peak-based, not simply band center):
  - **Amp-Weighted Peak Avg** (default)
  - **Power-Weighted Peak Avg**
  - **Unweighted Peak Avg**
  - **RMS Spectrum Centroid**
  - **RMS Max Peak**

### 4. 180°-Safe Spatial Phase Smoothing & Shape Cleanup
Clean up noisy measurement phases without smearing $0^\circ / 180^\circ$ nodal lines into artificial $90^\circ$ traveling waves:
- **Spatial Axial Phase ($2\phi$, 180°-safe)** — double-angle Gaussian neighborhood averaging ($2(\phi + 180^\circ) \equiv 2\phi$) with local complex polarity projection.
- **Spatial Complex Gaussian ($\text{Re}/\text{Im}$)** — Cartesian complex smoothing that passes smoothly through zero at $180^\circ$ nodal lines.
- **Spatial Smooth + Real-Normal ($0^\circ / 180^\circ$)** — spatial denoising followed by principal standing-wave alignment.
- **Real-Normal Snap (Principal $0^\circ / 180^\circ$)** — classic modal realification onto the principal phase axis.
- Includes live **MPC (Modal Phase Collinearity)** readout, auto-calibrated **Radius**, **Strength**, **Passes**, **Keep Mag**, and **Same Ref** zone boundary controls.

### 5. Shape Table Builder & ME'scope Export
- Save any single-line, band-summed, or cleaned ODS shape into the **Shape Table Builder**, optionally import existing ME'scope Shape Tables to inspect or append, add custom labels, and reorder shapes.
- **Export `Shape Table.TXT`** in standard ME'scope tab-delimited Spreadsheet Shape Table format (`"ME'scope Spreadsheet Shape Table"`, CRLF line endings, `+X.XXXXE±XX` scientific notation).

---

## Usage

1. Open the hosted app at [https://cjmiddleton225.github.io/mescope-ods-visualiser/](https://cjmiddleton225.github.io/mescope-ods-visualiser/), **or** open `index.html` locally in any modern browser (no build step or server required).
2. Drag and drop your ME'scope `.TXT` exports (Structure, FRF Data Block, and/or Shape Table) anywhere onto the window — or click **Load Files...** in the top bar.
3. Explore the FRF spectrum, select single lines or frequency bands, optionally clean noisy phases, add shapes to the table, and click **Export Shape Table.TXT**.

## Supported ME'scope Export Formats
Export from ME'scope via **File → Export → Spreadsheet (Tab-delimited `.TXT`)**:
- **Structure**: `"ME'scope Spreadsheet Structure"` (Points + Lines)
- **FRFs**: `"MEscope Spreadsheet Data Block"` (Frequency + Magnitude/Phase columns)
- **Shape Table**: `"ME'scope Spreadsheet Shape Table"` (Magnitude/Phase columns)

## License
MIT
