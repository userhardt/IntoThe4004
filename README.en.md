# Into the 4004 — 3D explorer of the Intel 4004 processor

[Versão em português](README.md)

A continuous-zoom explorer of the first commercial microprocessor, built on the **masks of the Intel
4004**: Intel's reference transparencies, scanned and corrected by the 4004.com project, which
published them with Intel's permission. The visit starts at the DIP-16 ceramic package, goes down to
the die, about 4 mm × 3 mm, enters the functional blocks and reaches every transistor, with the real
layers of diffusion, polysilicon, buried contacts, contacts and aluminium in 3D.

**Open in the browser:** <https://userhardt.github.io/IntoThe4004/?lang=en>

The page is in Portuguese and in English: the **English** / **Português** button in the top bar
switches between them, keeping the current view, and the choice is remembered. `?lang=en` or
`?lang=pt` in the address chooses the language directly.

## How to run

Nothing needs to be installed. On Windows, just double-click:

```
iniciar.bat
```

On macOS, double-click:

```
iniciar.command
```

On Linux, in a terminal, inside the project folder:

```
./iniciar.sh
```

Or, in PowerShell (Windows):

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1          # opens http://localhost:8004
```

If port 8004 is taken, the server uses the next free one (8005, 8006...) and says which it chose.

Use a browser with WebGL (Chrome, Edge, Firefox or Safari). Three.js (r160) is in `vendor/` and the
already extracted data is in `data/`, so it works offline. Opening `index.html` straight from the
disk (`file://`) does not work, because browsers block ES modules and `fetch` in that mode.

On macOS, the first time, the system may block `iniciar.command` because it came from the internet:
right-click it, choose "Open" and confirm. If the scripts lose their execute permission (for
example, when the folder is copied), run `chmod +x iniciar.sh iniciar.command` or use
`bash iniciar.sh`.

## How the server works

The application is only a set of static files (HTML, JavaScript, CSS and data). It has to be served
over HTTP because browsers block ES modules (`import`) and `fetch` in pages opened straight from the
disk (`file://`). The start scripts bring up a minimal HTTP server with what already comes with the
system.

### Windows: `serve.ps1`

A server written in PowerShell, with nothing to install:

1. **`iniciar.bat`** enters the project folder and calls `serve.ps1` with `-ExecutionPolicy Bypass`,
   which allows only that script to run, without changing the Windows settings. If the server
   fails, the window stays open to show the error.
2. **Port:** it uses the .NET `HttpListener` class at `http://localhost:8004/`. If the port is taken,
   it tries the next 19 and says which it chose.
3. **This machine only:** the address is `localhost`, so no other computer on the network can reach
   it.
4. **Browser:** it opens the page automatically (`-NoBrowser` turns this off).
5. **Serving:** for each request, it turns the URL path into a file inside the project folder (`/`
   becomes `index.html`) and returns its content with the right type: `.html`, `.js`, `.css`,
   `.json`, `.png`, `.svg`, `.ico`, `.md` and `.txt`. Other types go out as generic binary.
   - Requests that try to leave the folder (`../`) or point to files that do not exist get a 404.
   - The `Cache-Control: no-cache` header makes the browser always fetch the current version of the
     files after an edit, with no need to clear the cache.
   - An error in one request (for example, the browser cancelled the download of `data/masks.json`)
     does not bring the server down.
6. **Stop:** `Ctrl+C` or close the PowerShell window.

Options: `serve.ps1 -Port 9000` chooses another starting port; `serve.ps1 -NoBrowser` does not open
the browser.

### Linux and macOS: `iniciar.sh`

1. **`iniciar.command`** (macOS) only calls `iniciar.sh`. The Finder opens `.command` files in the
   Terminal, so a double-click is enough.
2. **Port:** the same rule as on Windows: it starts at 8004 and, if that is taken, tries the next 19.
3. **Server:** it uses Python 3's `http.server` module, which already comes with Linux and macOS,
   adjusted to behave like `serve.ps1`: `127.0.0.1` only, `Cache-Control: no-cache`, the same file
   types, 404 for folders and for paths outside the project, and a request with an error does not
   bring the server down.
   - Without Python 3, it tries, in this order, Ruby, PHP and BusyBox (without the `no-cache`).
   - On a macOS without Apple's command line tools, the system `python3` is only a shortcut to the
     installer. The script notices this and moves on to Ruby, which macOS still includes.
4. **Browser:** it opens the page with `open` (macOS) or `xdg-open` (Linux).
5. **Stop:** `Ctrl+C` or close the Terminal.

Options: `./iniciar.sh -p 9000` chooses another starting port; `./iniciar.sh -n` does not open the
browser; `./iniciar.sh --ajuda` shows the options.

Any other static server also works, for example `python3 -m http.server` or `npx serve`, as long as
it is started in the project folder.

## Levels of scale

There is a single, continuous zoom, with no change of scene: the view goes down from the package to
every transistor, and the current level is shown in the lower left corner. Beside the 3D view, the
circuit diagram shows the same circuit in 2D. The scale below is the approximate height of the area
visible on the screen.

| Level | Scale | Contents | Basis |
|---|---|---|---|
| Package | above 11 mm | Ceramic DIP-16 with the cavity open, pins and 25 µm bond wires | Illustrative model (standard DIP dimensions) |
| Whole die | 11 mm to 2.8 mm | Die of about 4.06 × 2.95 mm (estimated scale), 17 pads with the labels etched in the metal, map of the 15 functional blocks | Real masks; block boundaries documented, identified or approximate |
| Functional blocks | 2.8 mm to 0.7 mm | Index registers, address stack, instruction decoder, timing, data unit (ALU, accumulator), I/O buffers and control | Real masks |
| Logic gates | 0.7 mm to 0.12 mm | 498 gates recognised in the netlist (inverters, NAND, NOR, complex AOI and OAI gates and three-state drivers), with their output and inputs | Netlist extracted from the masks |
| Transistors | 120 µm to 9 µm | 2,308 devices in 3D, with diffusion, polysilicon, buried contacts, contacts and aluminium; a click highlights their electrical nodes | Real masks |
| Circuit diagram | 2D view (`E` key) | Whole circuit or the neighbourhood of the selection, as transistors or logic gates | Netlist extracted from the masks |

## Controls

- Navigate as on a map: dragging moves, the right button rotates and tilts, the wheel zooms at the cursor. A double click flies to the object.
- **Clicking a transistor** shows its type, estimated W/L, its block, the logic gate it belongs to and its gate, source and drain nodes. The nodes are highlighted on the die: the gate in orange, source and drain in cyan.
- **Clicking a wire** (metal, poly or diffusion) highlights the whole electrical node, in every layer. The panel lists the transistors it controls and those connected to it and, when the node follows a known signal, shows its name, such as `ACC.0` or `¬ACC.0`.
- **Logic gates** are recognised in the netlist: a load + transistors that pull the output to VSS (inverter, NAND-n, NOR-n and the complex gates: AOI, an inverted sum of products, and OAI, an inverted product of sums). Nine of them are three-state drivers: pins D0–D3, the four lines of the internal bus and a precharged node. They have no logic expression, because another circuit also drives the output; the panel shows what takes it to VDD and to VSS.
- Layers on/off (with a tip about each one), translucent metal (X-ray), oxide and passivation glass, vertical exaggeration from 1× to 25×, block map.
- **Circuit diagram** (the `3D | Schematic` button or the `E` key): the whole circuit drawn as an electronics schematic, in 2D.
  - *Transistor level*: each of the 2,308 devices becomes a symbol: pMOS (with a bubble on the gate), a load as a resistor, the bootstrap capacitor and ESD protection. VDD is drawn as a bar and VSS as ground, with no wire.
  - *Logic level* (`L` key): the 498 recognised gates become NOT, NAND, NOR, AOI, OAI or TRI (three-state drivers). The function is shown as an expression, for example `¬(A·B + C)`. Pass transistors, dynamic memories and capacitors stay as transistors.
  - Each symbol is at its physical position on the die. A relaxation step only pushes apart those that overlap (median displacement ~4 µm), so the blocks stay where they are on the chip. The wires follow the netlist: a minimum spanning tree of each node, with orthogonal routing and junction dots. Signals with more than 28 connections (clocks, timing) are shown as labels, as in a real schematic; "All wires" draws those wires too.
  - *Neighbourhood* (the "Whole circuit | Neighbourhood" button, the `V` key, or "Neighbourhood schematic" in the panel): a clean schematic of just the selection, drawn from left to right. On the left are what drives the inputs, in the middle the selection and on the right what is connected to the output. For a node: what drives it → what receives it. The wires run in vertical tracks with the name of the node. Connections that leave the neighbourhood become labels. Each column shows at most 32 items; the rest is indicated. Clicking a symbol moves the neighbourhood to it, which lets you walk through the circuit gate by gate, at both levels.
  - The selection is the same as in 3D: the chosen symbol is shown in yellow, the gate node in orange and the source/drain nodes in cyan. "Focus on selection" dims the rest. Hover to see the names of the nodes and click a wire to follow the signal. There is also a paper or a dark background.
- **Data and sources** (top bar): the origin of each piece of data, licences and credits and the bibliography, as in the sections below.
- **English / Português** (top bar): the other language, in the same view. On narrow screens the button shows only `EN` or `PT`.
- **Phones and narrow screens** (up to 760 px): the ☰ button opens the navigation and the layers, the information panel becomes a sheet at the bottom (the arrow collapses it) and the minimap and the help leave the screen. The scene and the schematic stay centred in the free area between the top bar and the sheet, and the starting view is framed for a portrait screen. In 3D, one finger moves and two fingers zoom and rotate; in the schematic, one finger moves and two fingers zoom (pinch). Two quick taps act as a double click. In the schematic, a collapsed sheet stays collapsed when another symbol is selected (the strip shows the name of the selection); in 3D, a new selection reopens it.
- **Low windows** (small laptop, phone held sideways): up to 700 px high, the legend of the schematic becomes compact; up to 610 px, it leaves the screen; up to 560 px, so does the minimap. This way nothing covers the information panel.
- Navigation tree, search (`ALU`, `R7`, `ACC.0`, `pin 9`, `VDD`, `#1234`, `node 56`; in Portuguese, `ULA`, `pino 9`, `nó 56`), minimap with the real image of the masks, scale and altitude (measured at the top of the highest visible layer, at the centre of the screen) and a shareable link (`#@x,y,dist,tilt,azim&s=dev:700`, plus `?lang=en` for English).

## Data: masks and extracted netlist

`tools/import-masks.ps1` downloads from www.4004.com the package of Lajos Kintli's analyser
(`i400x_analyzer_20210324.zip`) and reads the five layers of the 4004 (`i4004-diffusion/poly/metal/vias/contacts.bmp`,
1968 × 2706 pixels). The `vias` file holds the contacts between the metal and the layers below it, and
`contacts` holds the buried contacts. The package does not state the scale; the project uses 1.5 µm per pixel. It then extracts the netlist with the C# code in
`tools/MaskImporter.cs`, which PowerShell itself compiles with no dependencies:

- **gate (channel)** = poly ∧ diffusion ∧ ¬buried contact
- **conducting diffusion** = diffusion ∧ ¬gate
- **nodes** = connected components of metal, poly and diffusion, joined by the contacts (metal↔poly/diffusion) and by the buried contacts (poly↔diffusion)
- **devices** = connected components of gate; the terminals are the neighbouring diffusion nodes

The image is rotated 90° clockwise. That way the "©intel 71" notice and the index registers are in
the lower right corner and the order of the pads matches that of the DIP pins seen from above.

The package used is the one of 24 March 2021. 4004.com announced a re-release on 15 November 2022, but when
this project consulted the page its link still led to the 2021 one.

Outputs: `data/masks.json` (about 113 thousand rectangles in a compact binary encoded in base64, each one tagged with the node or device it
belongs to) and `data/netlist.json`.

```
powershell -ExecutionPolicy Bypass -File tools\import-masks.ps1
```

### Validation

The extraction reproduces **exactly** the count of the netlist Kintli published from the layout:

| Category | Extracted | Kintli (layout) |
|---|---:|---:|
| Transistors (switching + pass + bootstrapped load + driven pull-up) | 1,033 + 604 + 66 + 104 = **1,807** | 1,807 |
| Load resistors (gate at VDD) | **427** | 427 |
| Bootstrap capacitors | **66** | 66 |
| ESD protection | **8** | 8 |
| **Total** | **2,308** | 2,308 |

Other counts: Intel and Wikipedia speak of 2,300 transistors and
[WikiChip](https://en.wikichip.org/wiki/4004) of 2,250. The 2,308 here are all the gates over diffusion,
including those used as load resistors, capacitors or ESD protection; without the 66 capacitors there are
2,242.

The pads were identified by the labels etched in the metal itself (T, C, S, G, φ1, φ2, D0–D3, R0–R3,
RM, V), and the position of each one matches the die photo with the pin names in Intel's MCS-4
manual (1974). The two "G" pads fall on the same node, VSS.

Of the 778 buried contact windows, 7 have no overlapping polysilicon and diffusion: 6 are single pixels and
one measures 13 × 11 pixels. They connect nothing and were left as they are in the mask.

### Tests

```
node tools/test.mjs
```

It only needs Node 22.7 or later and takes a few seconds. It checks the counts above, the memory rows, the
pads and the blocks, and simulates the netlist transistor by transistor: the simulated chip runs the 46
instructions in random programs and is compared, cycle by cycle, with an emulator written from the MCS-4
manual (addresses, SRC, writes, CM-ROM, CM-RAM and SYNC). In the same simulation, every logic expression
shown on the screen and every signal name are checked. The simulation is logical, with no timing or
voltages. The messages of the test are in Portuguese.

The page has its own tests, in the `tests/` folder ([Playwright](https://playwright.dev/), in a headless Chromium
with software WebGL). They check loading and the error messages, the version of the files (`?v=`), the zoom from
the package to the transistor, clicking, the tree, the search, the link to the view, the circuit diagram, the
English version (no untranslated text), the panels in several window sizes and on phones, the touch gestures and
the drawing of each layer. Any script error or error message in the console fails the test.

```
cd tests
npm install
npx playwright install chromium
npx playwright test
```

GitHub Actions runs both sets on every push and pull request (`.github/workflows/testes.yml`).

## Accuracy

**Real (from the masks):** all the geometry, all 2,308 devices, the 1,081 nodes connected to them
and the connectivity, the position of the pads, the logo and the "4004" text. The netlist also has
19 loose pieces of metal, with no device, that form four inscriptions: "F.F." (the initials of Federico
Faggin), "4004", "© intel TM 71" and a round mark, whose purpose the sources used do not state.

**Interpreted:**
- *Scale.* The masks carry no measurements in µm. At 1.5 µm per pixel the die is 4.06 × 2.95 mm (12.0 mm²), in line with the 12 mm² published by the [Computer History Museum](https://www.computerhistory.org/revolution/artifact/285/1528). Every measurement in µm in the application depends on this value.
- *Boundaries of the functional blocks.* The index registers (documented position) and the address stack (a regular array, confirmed by the schematic: PC0–PC3 × 12 bits) are unmistakable. The other blocks were delimited by their relative position in the schematic and by the visible structure, checked by simulating the netlist, and the interface marks them as "approximate boundary".
- *Signal names.* Besides the nodes connected to pads (D0–D3, VDD, VSS, φ1…), 192 internal signals have names, on 336 nodes: cycle states, internal bus, OPR/OPA, accumulator, carry, TMP, DCL, stack pointer and words, registers and decoder lines. They were found by simulation: the node always had the value of the signal, or always the opposite one (`¬`). That does not guarantee that it is the same point that carries the name in Kintli's schematic. The others are shown as `node N`.
- *W/L* is estimated by computing the conduction in the drawn channel (Laplace equation, 1 pixel = 1 square), which also works for bent and comb-shaped channels. W and L are the sides of the rectangle with the same area and the same W/L. Lateral diffusion is not included.
- *Layer heights.* The five masks give the outline of each layer, and the transistor channel is computed from them. The heights and thicknesses are assumed, not measured; they show what passes over what and have an adjustable vertical exaggeration. The openings of the passivation glass over the pads are a guess, because the package does not include that mask.

## Structure

```
index.html              page, import map and "Data and sources" window; version number (?v=) of the
                        files: raise it when publishing a change to css/, js/, data/ or sources.en.html
sources.en.html         the "Data and sources" window in English (translation of the one in index.html)
favicon.svg             browser tab icon
og-image.png            link preview image (1200 × 630), made by tools/og-card.html
css/style.css           interface
js/i18n.js              language of the page (?lang=en, "English" button): tr() looks up each text in en.js
js/en.js                the texts of the page in English, keyed by the Portuguese text
js/data4004.js          architecture: pins/pads, blocks, states, instructions, sources
js/masks.js             reads masks.json/netlist.json, pads, classification, logic gates
js/signals.js           names of the internal signals per node (made by tools/test.mjs --sinais)
js/package.js           ceramic package and bond wires
js/schematic.js         2D circuit diagram: symbols, logic gates, routing of the nodes
js/main.js              3D scene, map camera, flight, transistor/node selection, search, labels, minimap
data/                   masks.json, netlist.json, LICENSE-masks.txt (made by the importer)
tools/                  import-masks.ps1 + MaskImporter.cs; og-card.html, the link preview card
                        (photographed in a headless browser); test.mjs + sim.mjs, the tests and the
                        simulation of the netlist (Node)
vendor/three/           Three.js r160 (MIT)
serve.ps1, iniciar.bat  local server (Windows)
iniciar.sh              local server (Linux and macOS)
iniciar.command         double-click shortcut for macOS
tests/                  tests of the page in a browser (Playwright); not part of the application
.github/workflows/      runs the tests on GitHub Actions on every push
LICENSE.txt             MIT licence of the code
```

The texts are written in Portuguese in the code and go through `tr()`; a text with no entry in
`js/en.js` stays in Portuguese and is listed in `window.__untranslated` (with `?lang=en` the list
should be empty).

## Data sources

| Data | Origin | How it entered the project | Where it is used |
|---|---|---|---|
| Masks: 5 layers (diffusion, polysilicon, aluminium, contacts, buried contacts), 1968 × 2706 px, scale estimated at 1.5 µm/px | Intel's reference transparencies, scanned and corrected by the 4004.com project (corrections: Tim McNerney and Fred Huettig), in the package `i400x_analyzer_20210324.zip` of Lajos Kintli's analyser. Masks © Intel Corporation | `tools/import-masks.ps1` downloads the package and reads the BMPs; `tools/MaskImporter.cs` turns them into rectangles → `data/masks.json` | 3D geometry of the die, minimap, selection |
| Netlist (2,308 devices, 1,081 nodes connected to them) | Extracted by this project from the same masks | `tools/MaskImporter.cs` → `data/netlist.json` | Connectivity, logic gates, circuit diagram |
| Reference count: 1,807 transistors + 427 loads + 66 capacitors + 8 ESD = 2,308 | Lajos Kintli's netlist, 4004.com | Written by hand in `js/data4004.js` | Only to validate the extracted netlist (`tools/test.mjs`) |
| Pad labels (T, C, S, G, φ1, φ2, D0–D3, R0–R3, RM, V) | Etched in the metal of the masks themselves | Read from the masks | Identification of the pads and of the power nodes |
| DIP-16 pinout, signals, states A1…X3, 46 instructions, clock, power supply, process, designers | Intel's MCS-4 manual (1974), Wikipedia ("Intel 4004") and material from 4004.com | Written by hand in `js/data4004.js` | Information panel, search, labels |
| Position of the index registers | The Chip Letter ("The Strangeness of the Intel 4004") | `js/data4004.js` (documented position) | Block map |
| Address stack (PC0–PC3 × 12 bits) | Regular structure in the masks, confirmed by the 4004.com schematic | `js/data4004.js` (identified) | Block map |
| Other functional blocks | Inferred from the relative position in the 4004.com schematic and from the structure visible in the masks, checked by simulating the netlist | `js/data4004.js` (approximate boundary) | Block map |
| Ceramic DIP package and bond wires | Illustrative model with the standard DIP-16 dimensions (2.54 mm pitch, rows 7.62 mm apart) | `js/package.js` | 3D scene of the package |
| Texts in Portuguese and in English | Written for this project | `js/main.js`, `js/data4004.js`, `js/en.js`, `sources.en.html` | The whole interface |

**This project's own interpretations, with no outside source:** the classification of the devices by
their connectivity (switching, pass, load, bootstrapped load, pull-up, capacitor, ESD), the recognition of
the logic gates and of their expressions (NOT, NAND, NOR, AOI, OAI), the names of the internal signals, the
scale of 1.5 µm per pixel, the estimated W/L, the heights of the layers and the drawing of the circuit
diagram.

**Software:** Three.js r160 (MIT), included in `vendor/three/`.

## Privacy

The page counts visits with Cloudflare Web Analytics, a script loaded from `static.cloudflareinsights.com`
(last line of `index.html`). According to
[Cloudflare](https://blog.cloudflare.com/free-privacy-first-analytics-for-a-better-web/), it uses no cookies
or local storage for this. Blocking it, or using the page offline, changes nothing in the application. The
project itself only stores, in the browser, the chosen language.

## Bibliography

- McNerney, T.; Kintli, L. *Complete artwork, schematics and simulator for the Intel MCS-4
  (4004 family)*. *The Intel 4004 Microprocessor*, 4004.com. <https://www.4004.com/research/mcs4/>
  (licence CC BY-NC-SA 3.0, <https://creativecommons.org/licenses/by-nc-sa/3.0/>).
- Intel Corporation. *License of Intel Corporation's 4004 microprocessor historical material*
  (Creative Commons non-commercial licence). The same text, converted to UTF-8, is in
  `data/LICENSE-masks.txt`.
- Intel Corporation. *MCS-4* (users manual of the MCS-4 set). 1974. Pinout in figure 3, die photo with
  the pin names, instruction cycle and command lines in sections II and III.
  <https://deramp.com/downloads/mfe_archive/011-Other%20Computers%20and%20Boards/Intel/MCS-4/MCS-4_Manual.pdf>
- Wikipedia. *Intel 4004*. <https://en.wikipedia.org/wiki/Intel_4004>
- The Chip Letter. *The Strangeness of the Intel 4004*.
  <https://thechipletter.substack.com/p/the-strangeness-of-the-intel-4004>

## Licence

Developed by Daniel Hardt Lima • Co-author: Claude Opus 5.6  
<https://github.com/userhardt>

The code and the original texts of this project are under the **MIT licence** (`LICENSE.txt`). It
does not cover the data described below, nor Three.js (`vendor/three/LICENSE`, MIT).

### Licence of the data

The 4004 masks are © Intel Corporation. The analyser package says that Intel authorised
non-commercial publication in November 2009, and it includes the text of the licence, a Creative Commons
**non-commercial** one, in a file dated 23 December 2008 (*License of Intel Corporation's 4004
microprocessor historical material*; the same text, converted to UTF-8, is in
`data/LICENSE-masks.txt`), and the 4004.com site publishes its work under **CC BY-NC-SA 3.0**
(<https://creativecommons.org/licenses/by-nc-sa/3.0/>). This project follows the more restrictive of
the two: attribution, non-commercial use and sharing under the same licence.
The mask images and the analyser are by Tim McNerney and Lajos Kintli (4004.com).
`data/masks.json` and `data/netlist.json` are derivative works and are distributed under the same
licence, CC BY-NC-SA 3.0.
That is why the project must remain **non-commercial**: no advertising, charges or sales.
This project is independent, not affiliated with or endorsed by Intel, and "Intel" is a trademark of
Intel Corporation. The same notice appears in the footer, in the lower right corner of the
application, and in "Data and sources" → "Licences and credits" (on screens narrower than 900 px the
footer does not fit and the notice is only there). The origin of each piece of data is in "Data
sources", above, and in the "Data and sources" window of the application.
