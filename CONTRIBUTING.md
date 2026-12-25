# Contributing

Thanks for taking a look! [Architecture](docs/architecture.md) explains what
lives where.

## Setup

```sh
npm install           # Node.js 22.12 or newer
npm run dev:ui        # the editor on http://localhost:5173, without a server
npm run dev:web       # the editor and the server, with a sign-in that needs no password
npm run dev:desktop   # the desktop app
```

All three reload when you change the UI or `packages/core`. To run the desktop
app from built files instead: `npm run build`, then
`npm run start --workspace=@wafflecad/desktop`.

## Before you open a pull request

```sh
npm run check            # format check, lint, typecheck, unit tests, build
npm run test:e2e         # the full app in Chromium; needs `npm run build` first
npm run test:e2e:pages   # the static build; needs `npm run build:pages` first
```

The e2e tests need a browser: run `npx playwright install chromium` once, or
set `CHROMIUM_PATH`. `npm run format` fixes formatting. CI runs all of this
plus a Docker build.

## Conventions

- **Logic goes in `@wafflecad/core` or in pure modules** that don't touch React or
  the DOM (reducer, tool state machine, snapping, hit-testing), so it can be
  unit-tested. Components stay thin.
- **One place decides what is drawn.** `core/src/geom/flatten.ts` feeds the
  canvas, the PDF exporter and the DXF writer; don't re-implement geometry in
  a backend.
- **Add a test with every fix or feature**, and for a bug a regression test
  that fails without the fix. In the e2e scripts, pass `check` a function when
  it reads the page, so that it waits for the UI.
- **Problems in a drawing are reported, not thrown.** The resolver returns
  `issues` and still draws everything it can.
- **Names.** Users see "Symmetrical Waffle"; `wafflecad` is the technical name
  in packages, file extensions and storage.
- Keep the UI text and docs in English.
