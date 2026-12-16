# ligouras.com

Personal site and CV for [ligouras.com](https://ligouras.com), built with Astro from a single `PROFILE.md` source of truth and deployed to GitHub Pages.

## Stack

- **Single source of truth:** `PROFILE.md` drives both the homepage (`src/pages/index.astro`) and the printable CV (`src/pages/cv/index.astro` → `dist/ligouras-cv.pdf`)
- **Astro** static site with OLED dark theme (`#09090b`), `Archivo` + `Space Grotesk` typography, and `#2563eb` accent
- **Build-time GitHub activity:** `src/lib/github-contributions.ts` fetches the 365-day contribution heatmap (without listing repos)
- **CV PDF generation:** `scripts/generate-cv.mjs` prints `/cv/` to `dist/ligouras-cv.pdf` via headless Chrome/Chromium
- **Unlisted static subpaths:** `hashimoto/`, `job/`, `grbc/`, `theology/` (redirect), and `CNAME` are copied into `dist/` by `scripts/copy-static.mjs`
- **Greek Bible College (`/grbc/`):** hub page `src/pages/grbc/index.astro`, driven by `src/data/grbc.ts` (works, semesters, first-year certificate progress); shared styles/fonts for the hub and papers in `grbc/assets/` and `grbc/fonts/`. The theology paper `grbc/theology/index.html` (and its PDF) is generated locally from the paper's Typst sources with `npm run theology` (needs `typst`; set `THEO_SRC` to override the source path) and committed, since CI has no access to the source. Its one-page poster `/grbc/theology/poster/` is a hand-written Astro page, `src/pages/grbc/theology/poster.astro`; update it by hand when the paper changes. The ΘΕΟΛ 201 final-exam study guide `grbc/theology-exam/index.html` (linked from the ΘΕΟΛ 201 row on `/grbc/`) is built the same way from the Markdown notes with `npm run theology-exam` (set `EXAM_SRC` to override the source path)

## Local development

```bash
npm install
npm run dev
```

To build the site + `dist/ligouras-cv.pdf` (and optionally refresh `public/ligouras-cv.pdf` as a fallback):

```bash
npm run build
npm run cv
npm run preview
```

## Deploy

GitHub Actions (`.github/workflows/deploy.yml`) builds and deploys `dist/` to GitHub Pages on push to `main` and daily at `06:00 UTC` so the GitHub activity graph stays current.

> In GitHub repo settings, ensure **Settings → Pages → Source** is set to **GitHub Actions**.
>
> Optional: if private contributions are hidden on your public profile, add a `GH_CONTRIBUTIONS_TOKEN` repository secret (`read:user` scope) so the build fetches full counts via GitHub GraphQL.
