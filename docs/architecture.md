# Architecture

An npm workspaces monorepo in TypeScript:

| Package            | What it is                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------- |
| `packages/core`    | Expressions, params, geometry, DXF, print tiling and PDF. No DOM and no Node.js APIs                |
| `packages/ui`      | The editor: React and Canvas 2D. The web app and the desktop app both run it                        |
| `packages/desktop` | A thin Electron shell: native file dialogs, a menu, and a question before closing with unsaved work |
| `packages/server`  | Express API with accounts and saved projects in SQLite (`node:sqlite`); also serves the built UI    |

`e2e/` drives the built app in a real browser, and `samples/` holds a
[sample project](file-formats.md#sample-project).

## From text to drawing

```
params text ──► parse ──► resolve in dependency order ──► values
                                                            │
document (entities, dimensions with formulas) ──► resolve ◄─┘
                                                     │
                                              ResolvedDrawing + issues
                                                     │
                          ┌──────────────────────────┼──────────────┐
                       canvas                       DXF        print tiling ──► PDF
```

- `resolveFullDocument` in `core/src/geom` does all of this. The UI runs it
  once per edit and shares the result.
- **Problems are data.** An entity that can't be computed becomes an `issue`,
  and everything else is still drawn.
- **Curves are flattened in one place**, `core/src/geom/flatten.ts`, for every
  output that needs it.
- **Mirrored copies are computed, never stored**, and are named
  `<mirror>.<source>`.

### Why there is no constraint solver

FreeCAD's Sketcher or SolveSpace solve constraints (parallel, tangent,
equal...) together, with a nonlinear solver. Here each entity has its own
definition, such as a start point, a length and an angle, and connects to
others only by anchoring a point to one of theirs. That is much simpler and
more predictable, but relations such as "make these two lines parallel" can't
be expressed. A solver could be added, but it is a large project of its own.

## The editor (`packages/ui/src`)

| Folder       | Contents                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------ |
| `state/`     | The reducer with all the editor's state, undo history, and hooks for actions and shortcuts |
| `canvas/`    | Drawing, hit-testing, snapping, and `toolSession.ts`: what each click does in each tool    |
| `tools/`     | The list of tools and how clicks become entities                                           |
| `panels/`    | Toolbar, side panels; `panels/properties/` has one file per kind of entity                 |
| `dialogs/`   | Print, sign-in and help, all built on `Modal`                                              |
| `io/`        | Files, autosave, share links, the desktop bridge, and saved projects                       |
| `styles/`    | One stylesheet per area                                                                    |
| `project.ts` | What a project is; shared by `state/` and `io/`                                            |

- **Undo** keeps earlier versions of the project. Edits that arrive as a
  stream, such as a drag or typing in a field, count as one step.
- **Unsaved work** is autosaved to the browser and restored after a reload or
  a crash. Opening a share link sets it aside, and a panel offers it back.
- **Saved projects** go through the `ProjectStore` interface
  (`io/projectStore.ts`), implemented by the browser's IndexedDB and by the
  server. A hosted backend would be a third implementation.
- **The desktop bridge** is `window.wafflecadNative`. Its type is written out
  in `ui/src/io/nativeBridge.ts`, `desktop/src/preload.ts` and
  `desktop/src/main.ts`; keep the three in step. The window is sandboxed and
  can't navigate away from the app.

## The server API

All under `/api`, in JSON. Sign-in is a session cookie. Errors look like
`{ "error": "..." }`.

| Request                               | Who                        | Does                                                               |
| ------------------------------------- | -------------------------- | ------------------------------------------------------------------ |
| `GET /health`                         | anyone                     | Answers `{ "ok": true }`                                           |
| `GET /auth/me`                        | anyone                     | The signed-in user, if any, and the sign-in mode                   |
| `GET /auth/google`, `/auth/dev-login` | anyone                     | Signs in; only the [configured](deployment.md#settings) one exists |
| `POST /auth/logout`                   | anyone                     | Signs out                                                          |
| `GET /drawings`                       | signed in                  | Lists your projects                                                |
| `POST /drawings`                      | signed in                  | Creates one: `title`, `document`, `paramsText`, `visibility`       |
| `GET /drawings/:id`                   | owner, or anyone if public | Reads one                                                          |
| `PUT /drawings/:id`                   | owner                      | Changes any of the same fields                                     |
| `DELETE /drawings/:id`                | owner                      | Deletes one                                                        |

The server checks the shape of what it stores but doesn't interpret drawings.
`createApp(config, db)` takes everything it depends on, so the tests run the
real app against an in-memory database.
