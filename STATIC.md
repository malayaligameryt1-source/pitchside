# Static build (GitHub Pages)

The live public copy of the site is served from the `docs/` folder on the
`main` branch (Settings -> Pages -> Deploy from a branch -> `main` / `/docs`).

`docs/` is a generated, server-free copy of the site:

- the six pages from `public/`, with links rewritten to be relative
- `assets/` copied as-is
- `data/` copied as-is, plus `data/static-api.json`, which holds the answers
  the old `/api/*` routes used to give, built from `data/sample.json`
- `assets/js/common.js` has an `api()` shim that reads `data/static-api.json`
  instead of calling a server

Everything at the repo root (`server.js`, `lib/`, `public/`, `data/`) is the
original version. Run it with `node server.js` when you want real fixtures and
a key. Nothing in `docs/` needs a key, and no key should ever be committed.

To refresh `docs/` after editing the site, rebuild it the same way: copy
`public/` into `docs/`, rewrite the absolute links, regenerate
`data/static-api.json` from `data/sample.json`.
