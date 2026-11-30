# Computing Tests — Grade 7

Live site: **https://yahyobek001-html.github.io/computing-7/**

A static revision-quiz site built from the Grade 7 Computing term presentation.
No build step is required to run it: open `index.html` through any static web server
(the app loads `data/*.json`, so `file://` will not work).

## Features

- 17 topics grouped into 5 units
- Practice mode (instant feedback + explanation) and timed exam mode
- Per-topic progress, best scores and a mistakes queue
- Results history with export/import backup
- Works offline after the first visit (service worker)
- Light and dark themes

## Editing the questions

All question data lives in `tools/build-data.mjs`. Edit it and run:

```bash
node tools/build-data.mjs
```

This regenerates `data/index.json` and one JSON file per topic.

## Deploy

The site is plain static files, so it can be served by GitHub Pages directly from
the repository root. `404.html` is not needed because the app uses hash routing.
