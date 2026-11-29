# Replit setup

## Run

The `Start application` workflow runs the Vite/Vinext development server with
`PORT=5000 npm run dev`. The preview is served on port 5000.

- Player: `/`
- Internal QA workbench: `/qa` (password protected)

For local development outside Replit, run `npm install` and `npm run dev`; the
server uses port 3001 when `PORT` is not set.

## Checks

```bash
npm run build
npm run lint
node --test tests/rendered-html.test.mjs
```

The build currently passes. The imported repository's full test command has
three known failures tied to missing external preview/source paths and an
assertion for the original hard-coded port. Lint also reports one existing
error in the bundled `.local/skills/mockup-sandbox` template.