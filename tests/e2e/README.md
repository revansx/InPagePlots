# Browser walkthrough

`walkthrough.mjs` checks InPagePlots in headless Chromium against a running
wiki. It is read-only: it saves nothing. It covers:

- lazy drawing, accessible names and descriptions, on Chameleon and Vector 2022
- the "Show data" button, `table="open"`, and the error box
- tooltips on hover, legend toggling, exploded slices staying out when
  slices are clicked, pie start angle and direction, the drop shadow
- slice labels: which are shown, inside or called out, none cut off or
  overlapping, on desktop and phone, after hiding a slice, and in print
- redrawing on resize, the narrow layout, and printing
- phone emulation (iPhone 13 and Pixel 7, in Chromium): fit, narrow layout,
  tap tooltips, tapping "Show data"
- the page without JavaScript: data tables instead of charts
- a PlotSpec from a newer version: the reload message and the data table
- editor text that looks like HTML or script: shown literally, never run
- fifty charts of 100 values each on an emulated phone with the CPU slowed 4×
- no JavaScript errors, and no requests to any other host

## Wiki setup

The extension enabled, and these pages, whose wikitext is kept in
`pages/` next to this file:

| Page | Content |
| --- | --- |
| `InPagePlots demo` | The specification's examples, two charts fed by Semantic MediaWiki through `Template:InPagePlots SMW chart`, and one invalid chart |
| `InPagePlots slice labels` | Pie and donut charts with each setting of `slicelabels` and `labelsinside` |
| `InPagePlots escaping test` | A chart whose title, labels and unit contain HTML and script |
| `InPagePlots fifty charts` | 50 charts of 100 values each |

The SMW charts also need `Template:InPagePlots SMW chart`,
`Template:InPagePlots CSV row`, `Property:IPP value` (type Number) and twelve
pages in `Category:InPagePlots test` with an `IPP value`.

## Running

Needs Node.js and Playwright with its Chromium. On Rocky Linux 8 Chromium also
needs the `at-spi2-atk` package.

```sh
mkdir /tmp/ipp-e2e && cd /tmp/ipp-e2e
npm install playwright && npx playwright install chromium
cp /path/to/InPagePlots/tests/e2e/walkthrough.mjs .
IPP_WIKI_URL=https://wiki.example/w IPP_INSECURE_TLS=1 node walkthrough.mjs
```

`IPP_WIKI_URL` is the wiki's script path (where `index.php` is). Add
`IPP_INSECURE_TLS=1` for a self-signed certificate. Results print as PASS/FAIL
lines; screenshots, a print PDF and `results.json` go to `IPP_OUTPUT`
(default `e2e-output`). The exit code is 0 when every check passes.

`IPP_PARTS=desktop,slices` runs only those parts, so that parts can run at the
same time, each with its own `IPP_OUTPUT`. Run `fifty` on its own: it measures
time.

The wiki must let people read without logging in. For a wiki that does not,
run a private server on the same machine (`php -S 127.0.0.1:…` with
`MW_CONFIG_FILE` set to a file that loads the wiki's `LocalSettings.php` and
allows reading) instead of opening the wiki.
