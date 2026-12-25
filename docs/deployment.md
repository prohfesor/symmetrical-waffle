# Deployment

There are two ways to host the web app:

|               | [Static site](#static-site)        | [Server](#server)                      |
| ------------- | ---------------------------------- | -------------------------------------- |
| Needs         | any static host, e.g. GitHub Pages | Docker or Node.js 22.12+               |
| Projects live | in the visitor's browser           | in the visitor's account on the server |
| Sign-in       | none                               | Google                                 |
| Sharing       | a link that contains the drawing   | a link to a public project             |

Files, DXF export and printing work the same in both. For running from source,
see the [quick start](../README.md#quick-start).

## Static site

```sh
npm run build:pages   # the site is in packages/ui/dist-pages
```

In this repository the `Deploy to GitHub Pages` CI job publishes it from
`main` once the checks pass.

- **Save in Browser** keeps projects in this one browser, on this one device.
  **Save File** makes a backup.
- **Share link** puts the compressed drawing after the `#` of the link, so it
  is not sent to the host. Whoever opens it gets their own copy. Very large
  drawings don't fit in a link; send the file instead.
- All of one user's `*.github.io` project sites share browser storage.

The server build falls back to this mode by itself when it can't reach its
API.

## Server

One process serves both the app and its API on port 8787.

**With Docker**, on any container host or a VPS:

```sh
docker build -t wafflecad .
docker run -p 8787:8787 -v wafflecad-data:/data --env-file packages/server/.env wafflecad
```

**With Node.js**, from the repository root:

```sh
npm install
npm run start:web   # builds everything, then starts the server
```

### Settings

Settings are environment variables; `packages/server/.env.example` lists them
all. The server also reads a `.env` file from the folder it is started in:

- `npm run start:web`: `.env` in the repository root
- `npm run dev:web`: `packages/server/.env`
- Docker: whichever file you pass with `--env-file`

| Variable                                   | Purpose                                                                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_SERVER_URL`                        | **Set this.** The address people open, e.g. `https://cad.example.com`. With `https://`, session cookies are marked `Secure` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in, see [below](#google-sign-in)                                                                                |
| `ALLOW_DEV_LOGIN`                          | `true` allows sign-in without a password on a public address, see [below](#sign-in-without-google)                          |
| `PORT`                                     | Port to listen on, 8787 by default                                                                                          |
| `DB_PATH`                                  | Database file. `/data/wafflecad.sqlite` in Docker, otherwise `packages/server/data/wafflecad.sqlite`                        |
| `SESSION_SECRET`                           | Optional: by default one is generated and kept in the database                                                              |
| `COOKIE_SECURE`                            | Overrides the `Secure` cookie choice                                                                                        |
| `FRONTEND_URL`                             | Only if the app is served from another address than the API; `npm run dev:web` sets it                                      |

If you map the container to another port, e.g. `-p 3000:8787`, set
`PUBLIC_SERVER_URL=http://localhost:3000`.

**Upgrading from an older `.env`:** a copy of an earlier `.env.example` sets
`DB_PATH=./data/wafflecad.sqlite` and `NODE_ENV=development`. Remove both lines
before using it with Docker: the first keeps the database off the `/data`
volume, and the second allows sign-in without a password.

### Google sign-in

1. In the [Google Cloud Console](https://console.cloud.google.com/apis/credentials),
   create an OAuth client ID of the type "Web application".
2. Add `<PUBLIC_SERVER_URL>/api/auth/google/callback` as an authorized
   redirect URI.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and restart.

### Sign-in without Google

Without Google credentials there is a stub login for development: it asks for
an email and a name, but **no password**, so anyone can sign in as anyone. It
is available when `PUBLIC_SERVER_URL` is a localhost address or `NODE_ENV` is
not `production` (the Docker image sets `production`; `npm run start:web` does
not). Otherwise sign-in is off unless `ALLOW_DEV_LOGIN=true`.

So on a public address **without Docker**, set `NODE_ENV=production`.

### Data and backups

Accounts, projects, sessions and the session secret are all in one SQLite
file. In Docker, keep a volume at `/data`, as in the command above, or the
data is lost with the container. To back up, stop the server and copy the
database file.

### Limits

- One instance only: SQLite is not shared between several. For that,
  replace `packages/server/src/db.ts` with a shared database.
- 500 projects per account and 5 MB per request.
- There is no rate limiting; add it in a reverse proxy if you need it.
- Sharing is by link: anyone with the link to a public project can view it and
  save their own copy, but not change the original.
