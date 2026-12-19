# GNSS Platform — Web

Admin web app for the GNSS field data platform: users, projects and their teams, field sessions, and a map of
collected positions coloured by fix quality.

React + Vite + TypeScript, shadcn/ui (Base UI), Tailwind CSS 4, Framer Motion, TanStack Query, React Router, MapLibre GL.
Talks to [gnss-platform-api](https://github.com/Rida-Lamiini/gnss-platform-api).

## Run

Needs [Bun](https://bun.sh) 1.3+ and the API running (default `http://localhost:3000`).

```bash
bun install
cp .env.example .env     # optional: change API_PROXY_TARGET
bun run dev              # http://localhost:5173, /api is proxied to the API
bun run build            # type-check + production build into dist/
```

## Deploying

- **Same domain as the API** (reverse proxy sends `/api` to the API): leave `VITE_API_URL` empty.
- **Separate domain**: build with `VITE_API_URL=https://your-api.example.com`, and on the API set
  `WEB_ORIGIN=<this app's URL>` and `COOKIE_SAMESITE=None` (HTTPS required for cross-site cookies).

`dist/` is a static single-page app: serve `index.html` for unknown paths.

## Pages

| Path | Page |
|---|---|
| `/login` | sign-in (admins and supervisors only) |
| `/` | overview: counts, latest sessions, projects |
| `/carte` | map: filter by project, toggle fix-quality classes, streets/satellite |
| `/projets`, `/projets/:id` | projects, team members, linked sessions |
| `/sessions` | field sessions: link to a project and operator |
| `/utilisateurs` | users (admins only) |
