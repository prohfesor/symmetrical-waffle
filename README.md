# Symmetrical Waffle

[![CI](https://github.com/prohfesor/symmetrical-waffle/actions/workflows/ci.yml/badge.svg)](https://github.com/prohfesor/symmetrical-waffle/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

A parametric 2D CAD editor where **every dimension can be a formula**. Bind
any length, radius or angle to named parameters in a plain text file, mirror
the result, export it to **DXF**, or print it at any scale tiled across real
paper.

### 👉 [**Try it live: prohfesor.github.io/symmetrical-waffle**](https://prohfesor.github.io/symmetrical-waffle/)

No install and no sign-in: your projects stay in your browser.

![The editor: a parametric plate and its mirror image](docs/editor.png)

Change `width = 120` in the parameters panel and the plate, its holes, the
mirror image and the dimensions all follow.

## Features

- **Formulas everywhere.** Any numeric field takes a number or a formula such
  as `=width / 2 + 3`.
- **Connected shapes.** Lines, circles, arcs, polylines and rectangles can
  anchor to each other's points, and stay connected as parameters change.
- **Live mirrors.** Mirrored copies are computed, so they follow the originals
  and the axis. Mirrors can be stacked for symmetry across two axes.
- **Tiled printing.** Pick the paper, scale and overlap, and get a multi-page
  PDF with crop marks and an assembly index sheet.
- **DXF export** that practically any CAD package can read.
- **Runs anywhere**: as a static site, as a desktop app, or
  [self-hosted](docs/deployment.md) with Google sign-in, cloud save and
  sharing.

<p align="center"><img src="docs/print.png" alt="The tiled print dialog" width="620"></p>

## Quick start

Requires Node.js 22.12 or newer.

```sh
npm install
npm run dev:ui        # the editor in your browser, http://localhost:5173
npm run dev:desktop   # or as a desktop window (Electron)
npm run dev:web       # or in the browser with accounts and cloud save
```

Then open `samples/l-bracket-plate.wafflecad.json` with **Open File...** to
see formulas, a mirror and dimensions at work.

## Tools and shortcuts

| Key                                      | Tool / action                                                                                       |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `S`                                      | Select: click to select, drag a free point to move it                                               |
| `L` `C` `R` `A` `P`                      | Line, Circle, Rectangle, Arc, Polyline (Enter, double-click or switching tools finishes a polyline) |
| `M`                                      | Mirror: click the entities, press Enter, then click two points for the axis                         |
| `D` `K`                                  | Linear dimension, Radius dimension                                                                  |
| `F3` / `F9`                              | Toggle object snap / 1 mm grid snap                                                                 |
| `Shift`                                  | While placing a point: constrain the direction to 15° steps                                         |
| `Ctrl+Z` / `Ctrl+Shift+Z`, `Ctrl+Y`      | Undo (while drawing: the last click) / redo; `Cmd` on a Mac                                         |
| `Esc` / `Delete`                         | Cancel the shape in progress / delete the selection                                                 |
| Space-drag, middle or right-drag, scroll | Pan, pan, zoom                                                                                      |

Shortcuts follow the physical key, so they work on any keyboard layout. The
**?** button in the app has the full help.

## Limitations

- There is no constraint solver ("make these two lines parallel"): shapes
  connect by anchoring points. [Why](docs/architecture.md#why-there-is-no-constraint-solver).
- One layer; no hatching, filled regions or text entities.
- The dimension tools make length and radius dimensions. Diameter, angle and
  point-to-point dimensions are drawn and exported, but can only be added by
  [editing the project file](docs/file-formats.md#dimensions).
- Dragging moves only an entity's own point, such as a line's start or a
  circle's center. Other vertices are edited in the Properties panel.
- In PDFs, characters outside Latin-1 (such as Cyrillic) are transliterated.

## Documentation

- [File formats](docs/file-formats.md): the params file, the project file, DXF
  and PDF output, and the sample project
- [Deployment](docs/deployment.md): Docker, Node or a static host; settings,
  Google sign-in and backups
- [Architecture](docs/architecture.md): the packages, how a drawing is
  computed, and the server API
- [Contributing](CONTRIBUTING.md): setup, tests and conventions

## License

[Apache-2.0](LICENSE)
