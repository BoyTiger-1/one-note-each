# Run it

Needs Node 24 or newer.

```
cd app
npm install
npm run dev
```

Open http://localhost:5132

`npm run build` writes the static site to `app/dist`. All paths are relative, so it can be served from any folder. `npm run preview` serves that build on the same port.

Microphone and camera input need https or localhost.

## Tests

```
npm test                  # 43 unit tests, about two seconds
node tests/e2e.mjs 1      # browser checks against app/dist, in five parts
node tests/e2e.mjs 2
node tests/e2e.mjs 3
node tests/e2e.mjs 4
node tests/e2e.mjs 5
node scripts/audio-check.mjs --all   # measures every tune in every sound, about a minute
npm run evaluate          # recreates the numbers on the How it works page, under a minute
node tests/screens.mjs 1440 900   # pictures in docs/, from app/dist
```

Build before running the browser checks. They look for the Playwright headless shell in `~/Library/Caches/ms-playwright`. Set `CHROME=/path/to/chrome` to use another one.
