# File formats

- [Params file](#params-file)
- [Project file](#project-file)
- [DXF export](#dxf-export)
- [Tiled PDF](#tiled-pdf)
- [Sample project](#sample-project)

## Params file

Plain text, one parameter per line. This is what the **Parameters** panel
edits.

```
# comments start with '#'
width = 120
height = 80
diagonal = sqrt(width^2 + height^2)   # they can also end a line
```

- Order doesn't matter: a parameter can use one defined further down.
- Names consist of letters, digits and underscores, and don't start with a
  digit. Built-in names can't be redefined.
- Circular references, undefined names and syntax errors are listed in the
  panel; the rest of the file still works.

| Expressions |                                                                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| Operators   | `+ - * / % ^` and parentheses. `^` is right-associative and binds tighter than unary minus: `-2^2` is `-4`                  |
| Constants   | `pi` `e`                                                                                                                    |
| Angles      | `sin cos tan asin acos atan atan2` work in degrees; add `_rad` for radians (`sin_rad`). `deg` and `rad` convert to each one |
| Rounding    | `floor` `ceil` `round(x)` `round(x, digits)`                                                                                |
| Other       | `sqrt abs sign pow exp ln log10 min max hypot`                                                                              |

## Project file

One `.wafflecad.json` file holds the drawing and its params text, word for
word. The desktop app, the web app and cloud save all use this format.

```json
{
  "formatVersion": 1,
  "document": {
    "formatVersion": 1,
    "title": "Plate",
    "units": "mm",
    "layers": [{ "id": "layer0", "name": "Default", "visible": true }],
    "entities": [
      { "id": "plate", "kind": "rectangle", "corner": { "kind": "free", "x": 0, "y": 0 }, "width": "=width", "height": 80 },
      { "id": "hole", "kind": "circle", "center": { "kind": "anchor", "ref": "plate.center" }, "radius": "=width / 10" }
    ],
    "dimensions": [{ "id": "d1", "target": { "kind": "circleDiameter", "entityId": "hole" }, "displayOffset": 10 }]
  },
  "paramsText": "width = 120\n"
}
```

A damaged file, or one from a newer version of the app, is refused with a
message. `units` and `layers` are stored but not used yet: every drawing is in
millimeters, on one layer.

### Entities

Every numeric field is a number or a formula string starting with `=`. Angles
are in degrees, counter-clockwise from the X axis.

A **point** is either free, `{ "kind": "free", "x": 0, "y": "=height / 2" }`,
or anchored to another entity's named point,
`{ "kind": "anchor", "ref": "plate.corner2" }`.

| `kind`      | Fields                                                                                                                                                              | Named points                      |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `line`      | `p1`; `mode`: `"twoPoint"` with `p2`, or `"polar"` with `length` and `angle`                                                                                        | `p1` `p2`                         |
| `circle`    | `center`, `radius`                                                                                                                                                  | `center`                          |
| `arc`       | `center`, `radius`, `startAngle`, `endAngle`                                                                                                                        | `center` `start` `end`            |
| `rectangle` | `corner`, `width`, `height`, optional `rotation`                                                                                                                    | `corner0` ... `corner3`, `center` |
| `polyline`  | `start`, `closed`, `segments`: each `{ "kind": "relative", "dx", "dy" }` or `{ "kind": "polar", "length", "angle" }`                                                | `start` `end`, `v0` `v1` ...      |
| `mirror`    | `axis`: `{ "p1", "p2" }`; `sources`: ids of the entities to reflect. The copies are named `<mirror>.<source>`, e.g. `mirror1.hole`, and can be used like any entity | `a1` `a2`                         |

### Dimensions

A dimension has an `id`, a `target`, a `displayOffset` (how far from the
geometry it is drawn, in mm; for `lineAngle`, the radius of its arc) and an optional `precision` (decimals).

| `target.kind`               | Other fields                                                                           | Tool     |
| --------------------------- | -------------------------------------------------------------------------------------- | -------- |
| `lineLength`                | `entityId`                                                                             | Length   |
| `pointDistance`             | `from`, `to`: named points such as `"plate.corner0"`                                   | Distance |
| `circleRadius`, `arcRadius` | `entityId`                                                                             | Radius   |
| `circleDiameter`            | `entityId`                                                                             | Diameter |
| `arcAngle`                  | `entityId`                                                                             | Angle    |
| `lineAngle`                 | `line1`, `line2`: ids of lines that aren't parallel; optional `reversed1`, `reversed2` | Angle    |

Two crossing lines make four angles. `lineAngle` measures the one that opens
towards the `p2` of both lines; `reversed1` or `reversed2` set to `true` makes
it open towards that line's `p1` instead. Lines that don't reach each other are
extended to where they would cross.

## DXF export

An ASCII DXF R12 (AC1009) file. This old version is chosen on purpose: it is
simple, and KOMPAS, AutoCAD, LibreCAD, QCAD, Fusion 360, Inkscape, FreeCAD and
others all read it.

- Geometry is on the `GEOMETRY` layer as `LINE`, `CIRCLE`, `ARC` and
  `POLYLINE` entities.
- Dimensions are on the `DIMENSIONS` layer as plain lines and `TEXT`, not as
  native `DIMENSION` entities, so they look the same in every viewer.

## Tiled PDF

The print dialog splits the drawing over as many sheets as the paper size,
orientation, scale, margin and overlap require. Its preview shows the sheets
as they will be glued together and uses the same layout code as the PDF.

- Neighbouring sheets share an overlap strip, optionally shaded, with optional
  crop and registration marks.
- Each sheet can carry a title block with its position: `A1`, `B3`...
- Empty sheets are skipped by default. Click any sheet in the preview to leave
  it out or bring it back.
- The optional index sheet shows the whole drawing with every sheet's outline
  and label; skipped sheets are crossed out.

## Sample project

`samples/l-bracket-plate.*` is a plate with two holes and its mirror image:

- `.wafflecad.json`: the project; open this one in the app
- `.params.txt`: its params on their own
- `.dxf` and `.pdf`: the exports

After changing `packages/core`, regenerate them with `npm run samples`.
