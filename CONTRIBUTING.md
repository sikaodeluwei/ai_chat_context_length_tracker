# Contributing to Context Meter

Load the checkout as an unpacked extension using the [installation guide](README.md#install-from-source). No build step or API key is needed. Keep message text, draft text and file names out of logs and persistent storage. Use local, synthetic examples when investigating extraction bugs.

## Report a problem

Include the site, browser version, extension version, language, plan or window, selected mode, what you expected and what happened. Mention whether the meter said **partial** or **Loaded messages only**. Never post private chat links, account details, full page dumps, tokens or unredacted screenshots.

## Run the tests

Use Node.js 22 or newer. The tests use a disposable browser profile and supply HTML locally. They require no account.

```sh
npm install --ignore-scripts --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node --test --test-concurrency=1 tests/extension.cjs tests/extraction.cjs tests/estimator.cjs tests/pricing.cjs
```

The integration tests exercise the full unpacked extension. Set `CONTEXT_METER_ROOT` to the absolute directory of an extracted package to test it instead. For the Chromium integration tests only, set `METER_BROWSER=msedge` to try a local Edge installation that permits loading unpacked extensions.

For tokenizer changes, run the [text benchmark and browser replay](docs/accuracy.md). Report the reference used and any regressions. Keep benchmark downloads outside the repository. For page layout changes, add a small local fixture that reproduces the error. Check narrow windows and both interface languages when touching the controls.

## Package a build

Use Python 3.10 or newer and run `python tools/package.py`. The output under `dist/` contains the manifest, scripts and licenses. Extract it into an empty folder and load that folder in the browser. The verification workflow tests the extracted files and uploads the ZIP as a workflow artifact. Publishing an extension to a browser store is a separate step.

Keep third-party licenses alongside their code. Project contributions use the [MIT License](LICENSE).
