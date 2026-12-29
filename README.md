# InPagePlots

A MediaWiki extension for adding bar, line, stacked area, pie and donut charts to wiki pages, with the chart's data written in the page itself as CSV. Charts are drawn in the reader's browser by a bundled copy of Apache ECharts; the server only checks the tag and writes the data out as an HTML table, which readers without JavaScript see instead of the chart.

```
<inpageplot type="bar" title="Tickets closed per quarter" ylabel="Tickets">
Quarter,Team A,Team B
Q1 2026,12,9
Q2 2026,15,11
Q3 2026,9,14
Q4 2026,18,13
</inpageplot>
```

The extension needs no configuration, no database tables and no server software beyond MediaWiki. No editor input is ever run as code.

> **Status:** in development (0.1.1). Not yet compatible with, or a drop-in replacement for, the archived Graph extension: `<graph>` charts must be rewritten.

## Requirements

- MediaWiki 1.43 LTS or the current stable release

## Installation

1. Get the extension into `extensions/InPagePlots`. The folder must have that name, not the repository's. In the `extensions` directory:

   ```sh
   git clone https://github.com/revansx/mediawiki-extensions-InPagePlots.git InPagePlots
   ```

   If you download the ZIP file instead, rename the folder in it to `InPagePlots`.
2. Add this line to `LocalSettings.php`:

   ```php
   wfLoadExtension( 'InPagePlots' );
   ```

## Usage

A chart is one `<inpageplot>` tag. Its attributes choose the chart type and options; its content is CSV:

- The first line is the header row: the category column's name, then one name per series.
- Each following line is a category: its label, then one value per series. An empty cell means "no value".
- Numbers use a full stop as the decimal mark and have no thousands separators.
- Lines starting with `#` are comments. Lines starting with `@` are reserved for later versions.

Pie and donut charts take two columns: label and value.

From templates, use `{{#tag:inpageplot|…|type=line|smooth=yes}}`. In that form yes/no attributes must be written out.

The chart types are `bar`, `line`, `area`, `pie` and `donut`. For pie and donut charts, `slicelabels` (`yes`, `no`, `auto`) decides whether slices are labelled, with `yes` making room for the labels at any chart size, and `labelsinside` (`yes`, `no`, `auto`) whether the labels go inside the slices or outside with call-outs. The full attribute reference, with examples, is in `docs/InPagePlots_Specification.md`.

## Configuration

All settings are optional.

| Setting | Default | Purpose |
| --- | --- | --- |
| `$wgInPagePlotsRenderer` | `'echarts'` | Which renderer draws charts |
| `$wgInPagePlotsMaxPlotsPerPage` | `50` | Charts drawn on one page |
| `$wgInPagePlotsMaxDataPoints` | `5000` | Values allowed in one chart |
| `$wgInPagePlotsMaxSeries` | `20` | Series (or slices) allowed in one chart |
| `$wgInPagePlotsMaxInputSize` | `100000` | Bytes allowed between one pair of tags |
| `$wgInPagePlotsPalette` | Okabe–Ito, 8 colours | Default series colours |
| `$wgInPagePlotsDefaultHeight` | `400` | Chart height in pixels when a tag gives none |
| `$wgInPagePlotsDataTable` | `'collapsed'` | Default for the `table` attribute: `collapsed`, `open` or `none` |
| `$wgInPagePlotsDefaultMode` | `'auto'` | Default for the `mode` attribute: `auto` (light or dark, like the page), `light` or `dark` |
| `$wgInPagePlotsDefaultSliceLabels` | `'auto'` | Default for the `slicelabels` attribute: `yes`, `no` or `auto` |
| `$wgInPagePlotsDefaultLabelsInside` | `'auto'` | Default for the `labelsinside` attribute: `yes`, `no` or `auto`. Use `'no'` for call-outs only |

Pages with charts are listed in the hidden tracking category "Pages with plots", and pages with charts that cannot be drawn in "Pages with broken plots".

## Extending

Other extensions can add chart types without changing this one: register a class implementing `MediaWiki\Extension\InPagePlots\ChartType\ChartType` under the `InPagePlotsChartTypes` attribute, and its client-side builder with `require( 'ext.inPagePlots' ).registerBuilder( type, build )` from a module the chart type lists in `getClientModules()`. Renderers are registered the same way under `InPagePlotsRenderers`.

## Development

```sh
npm install && npm test             # JavaScript lint, message checks and QUnit tests (in Node)
composer install && composer lint   # PHP syntax check and file permissions
composer phpcs                      # PHP code style
npm run build:echarts               # rebuild resources/lib/echarts/ from the pinned ECharts version
```

PHPUnit runs from MediaWiki core:

```sh
composer phpunit:entrypoint -- extensions/InPagePlots/tests/phpunit
```

`make ci` runs the whole suite in Docker, the same way GitHub Actions does on every push and pull request. It uses the `build` submodule (docker-compose-ci). `make composer-phan` runs Phan static analysis. Without Docker, run it directly with `MW_INSTALL_PATH=/path/to/mediawiki php -d memory_limit=4G vendor/bin/phan --allow-polyfill-parser`; it needs no php-ast extension.

The design is described in `docs/InPagePlots_Specification.md`.

## License

GPL-2.0-or-later. See `COPYING`.

The bundled Apache ECharts build in `resources/lib/echarts/` is under the Apache License 2.0 (with ZRender under BSD-3-Clause and tslib under 0BSD); see the licence files in that folder. Apache-2.0 is compatible with GPL-3.0, so the extension and the library can be distributed together under GPL-3.0, which "GPL-2.0-or-later" allows.
