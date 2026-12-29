# InPagePlots – Extension Spec (v1)

Dec 21, 2026 · Richard Evans

## Summary

InPagePlots lets wiki editors add bar, line, stacked area and pie charts to any wiki page, with the chart's data written in the page itself. An editor writes a short `<inpageplot>` tag with a few options and the data as CSV between the tags; readers see a chart.

The data stays in the page's wikitext, so the chart is edited, diffed, reverted and protected like any other text. The extension adds no data pages, no database tables and no external data sources: a chart can show only the data written inside its own tag.

Charts are drawn in the reader's browser by Apache ECharts, which is bundled with the extension. On the server the extension only reads the tag, checks it and writes out the data as an HTML table. No editor input is ever run as code, either on the server or in the browser.

How a chart is drawn is kept separate from how it is written. A setting selects the renderer; v1 ships one, ECharts in the browser. A later version can add a server-side renderer, such as R with ggplot2 run through Shellbox, without any change to the pages that use the tag.

Version 1 has two goals of equal weight: deliver the four chart types below, and establish an architecture that later chart types, options and renderers can be added to without changing existing pages and without reworking what v1 built. Where the two pull apart, the architecture wins.

The extension replaces the archived Graph extension for the uses that matter most, but it is not compatible with it. Pages that used `<graph>` must be rewritten in the new syntax.

## Scope

Version 1 covers four chart types, written with one tag and drawn in the browser.

**In scope**

- Bar charts: vertical or horizontal, grouped or stacked, including 100 % stacked
- Line charts: straight or smoothed, with or without point markers
- Area charts: filled line charts, stacked or overlapping, including 100 % stacked ("stacked geometry")
- Pie and donut charts (`type="pie"` and `type="donut"`)
- Bar charts with some series drawn as lines, for example actual values as bars and a target as a line
- A second value axis on the right for selected series
- Title, axis labels, value range, value labels, legend position, colours and height set by the editor
- A data table generated from the same data, shown under the chart on request and in place of the chart when JavaScript is unavailable
- Read-only display on desktop and mobile browsers
- Use from templates through `{{#tag:inpageplot|…}}`
- A renderer setting, so other renderers can be added later without changing the page syntax
- The extension points described under "Architecture for later growth": chart-type and attribute registries, a versioned `PlotSpec`, and reserved syntax in the data block

**Out of scope for v1**

- Compatibility with the Graph extension or with Vega specifications
- Reading data sources itself: other wiki pages, `Data:` pages, files, URLs, Semantic MediaWiki or Cargo. Data from those reaches a chart only as CSV that templates or parser functions expand into the tag (see "Using with Semantic MediaWiki")
- Scatter, bubble, box plot, heatmap, histogram and other chart types
- Time or numeric x axes. The first column is always treated as an ordered list of categories.
- Logarithmic axes
- Annotations, reference lines and shaded ranges
- A server-side renderer (R or any other); only the setting and the interface for it are part of v1
- A visual chart builder, and editing charts in VisualEditor's own interface
- Dark-mode palettes for the bars, lines and slices (text and axes do follow dark mode)
- 3D pie charts. They need the separate WebGL-based ECharts-GL add-on, give up SVG output and screen-reader support, and make front slices look larger than back ones. `shadow` gives depth without that cost.
- Interactive features beyond tooltips and legend toggling: zoom, pan, brushing, drill-down

## Requirements and compatibility

The extension targets MediaWiki 1.43 LTS and the current stable release, and must not depend on any particular skin.

| Area | Requirement |
| --- | --- |
| MediaWiki | 1.43 LTS and the current stable release at the time of the 1.0.0 release; both are tested |
| PHP | Whatever the supported MediaWiki releases require (8.1 or later for 1.43) |
| Skins | Skin-independent; tested on Chameleon and Vector 2022. Minerva is best-effort. |
| Desktop browsers | Current Chrome, Firefox, Edge and Safari |
| Mobile browsers | Current Safari on iOS and Chrome on Android, read-only display |
| Server dependencies | None beyond MediaWiki itself |
| Wiki configuration | No changes required |
| Other extensions | None required. Works alongside Scribunto, ParserFunctions and Variables for building charts from templates. |
| Graph extension | Not compatible, and not required to be uninstalled. The two tags are independent. |

## Usage

A chart is one `<inpageplot>` tag. Its attributes set the chart type and options; its content is the data as CSV.

### Basic example

```
<inpageplot type="bar" title="Tickets closed per quarter" ylabel="Tickets">
Quarter,Team A,Team B
Q1 2026,12,9
Q2 2026,15,11
Q3 2026,9,14
Q4 2026,18,13
</inpageplot>
```

This draws a grouped bar chart with four categories on the x axis and two series, "Team A" and "Team B".

### Data format

The content between the tags is CSV.

- The first non-empty line is the header row. The first header names the category column; every other header names a series.
- Every following line is one category: the first cell is its label, the other cells are that category's values, one per series.
- Categories are drawn in the order they are written.
- Values are plain numbers with a full stop as the decimal mark: `12`, `-3.5`, `0.25`, `1.2e6`. Thousands separators, currency symbols and percent signs are not allowed in the data; use the `unit` attribute for those.
- An empty cell means "no value". Lines draw a gap there and bars are left out.
- Fields may be quoted with double quotes, following RFC 4180, so labels can contain commas: `"Paris, France",12`.
- Leading and trailing spaces around each field are ignored. Empty lines are ignored.
- `separator="semicolon"` or `separator="tab"` changes the separator, for data pasted from spreadsheets that use one.
- Every data row must have the same number of fields as the header row.

For pie and donut charts the data has exactly two columns: label and value. Values must not be negative.

The layout of the data depends on the chart type. Bar, line and area charts use the category layout described above; pie and donut use the label-and-value layout. Later chart types may define their own layouts, for example x–y pairs for scatter charts.

**Comments and reserved lines**

- A line whose first non-space character is `#` is a comment and is ignored. Comments may appear anywhere in the data, including before the header row.
- A line whose first non-space character is `@` is reserved for directives in later versions, such as annotations, reference lines or named data sections. In v1 such a line is an error ("Lines starting with @ are reserved"), so no existing page can contain one when directives are introduced.
- A label that really starts with `#` or `@` is written in double quotes: `"#1",5`.

### Attributes

Attribute names and values are case-insensitive, except for text such as titles and series names. A yes/no attribute can be written bare (`stacked`), or as `stacked="yes"` or `stacked="no"`. An attribute the extension does not know is an error, so that a typing mistake is reported rather than silently ignored.

Two limits come from MediaWiki itself, not from the extension:

- In the `{{#tag:inpageplot|…}}` form a bare attribute is ignored by MediaWiki, so yes/no attributes must be written out: `smooth=yes`.
- In the `<inpageplot …>` form the first `>` ends the tag, even inside quotes, so an attribute value cannot contain `>`. Use the `{{#tag:}}` form for such text.

| Attribute | Applies to | Values | Default |
| --- | --- | --- | --- |
| `type` | all | `bar`, `line`, `area`, `pie`, `donut` | `bar` |
| `title` | all | text | none |
| `subtitle` | all | text | none |
| `height` | all | pixels, 150 to 1200 | `400` |
| `legend` | all | `top`, `bottom`, `left`, `right`, `none` | `bottom` (`right` for pie and donut) |
| `colors` | all | comma-separated list of `#rgb`, `#rrggbb` or CSS colour names, one per series (per slice for pie and donut); if there are more series or slices than colours, the list starts again from the first colour | the configured palette |
| `labels` | all | yes/no: show the value on each bar, point or slice | `no` |
| `unit` | all | text shown after values in labels, tooltips and the value axes, for example `%` or `kg`. A unit that starts with a letter is separated from the number by a space (`4.2 bar`, `12 kg`); other units follow it directly (`45%`, `90°`) | none |
| `decimals` | all | 0 to 6: decimals shown in labels and tooltips | as entered |
| `separator` | all | `comma`, `semicolon`, `tab` | `comma` |
| `alt` | all | text description for screen readers | generated from the title and type |
| `xlabel` | bar, line, area | text for the category axis (the vertical axis when `horizontal` is set) | none |
| `ylabel` | bar, line, area | text for the value axis (the horizontal axis when `horizontal` is set) | none |
| `ymin`, `ymax` | bar, line, area | number | chosen by the chart |
| `stacked` | bar, area | yes/no, or `percent` for 100 % stacking | `no` |
| `horizontal` | bar | yes/no: categories on the vertical axis | `no` |
| `lines` | bar | comma-separated series names to draw as lines | none |
| `y2` | bar, line, area | comma-separated series names to plot against a second value axis: on the right, or along the top when `horizontal` is set | none |
| `y2label` | bar, line, area | text for the second axis | none |
| `y2min`, `y2max` | bar, line, area | number | chosen by the chart |
| `smooth` | line, area | yes/no: smoothed curves | `no` |
| `markers` | line, area | yes/no: a dot at each value | `yes` for line, `no` for area |
| `hole` | donut | size of the centre hole, 20 to 80 percent of the radius | `50` |
| `percent` | pie, donut | yes/no: show each slice's share in labels and tooltips | `yes` |
| `slicelabels` | pie, donut | `yes`, `no`, `auto`: whether slices are labelled. `yes` labels every slice at any chart size and makes room for the labels; `auto` labels them where there is room | the configured default (`auto`) |
| `labelsinside` | pie, donut | `yes`, `no`, `auto`: whether labels go inside the slices, or outside with call-out lines; `auto` decides for each slice | the configured default (`auto`) |
| `explode` | pie, donut | comma-separated slice labels to pull out from the centre | none |
| `explodeoffset` | pie, donut | distance an exploded slice is pulled out, 5 to 40 pixels | `10` |
| `start` | pie, donut | angle where the first slice begins, 0 to 359 degrees, measured clockwise from 12 o'clock | `0` |
| `direction` | pie, donut | `clockwise`, `counterclockwise`: the order in which slices follow the first | `clockwise` |
| `shadow` | pie, donut | yes/no: a subtle drop shadow under the slices | `no` |
| `table` | all | `collapsed`, `open`, `none`: the data table under the chart | the configured default (`collapsed`) |
| `mode` | all | `auto`, `light`, `dark`: `auto` is light or dark like the page around the chart; the others look the same on every page | the configured default (`auto`) |

Series named in `lines` or `y2` must match a header exactly, and slices named in `explode` must match a label exactly; otherwise the chart is refused with an error naming the unknown series or slice. At least one series must stay on the first value axis. `lines` and `y2` also work on horizontal bar charts. Exploded slices keep their size and order; only their position changes. The drop shadow is a fixed, soft shadow chosen to add depth without changing how large any slice looks; it has no settings of its own. Series on the second axis are not stacked with the others.

`slicelabels` and `labelsinside` can also be written bare, which means `yes`. What a label says is decided by `labels` (the value) and `percent` (the share). See "Slice labels" for the exact rules.

### More examples

Stacked area, as 100 % shares:

```
<inpageplot type="area" stacked="percent" title="Storage by type" ylabel="Share of total">
Month,Images,Documents,Video
Jan,40,35,25
Feb,38,34,28
Mar,35,30,35
</inpageplot>
```

Bars with a target line and a second axis:

```
<inpageplot type="bar" lines="Target,Cost" y2="Cost" ylabel="Units" y2label="Cost (USD)" title="Production">
Month,Built,Target,Cost
Jan,120,130,5400
Feb,135,130,6100
Mar,128,140,5900
</inpageplot>
```

Donut chart:

```
<inpageplot type="donut" title="Open issues by severity" explode="Critical" start="90" shadow>
Severity,Issues
Critical,3
High,11
Medium,24
Low,40
</inpageplot>
```

Pie chart that is always fully labelled, inside the slices where possible, also on phones:

```
<inpageplot type="pie" title="Requests by region" slicelabels="yes" labelsinside="yes" legend="none">
Region,Requests
North America,420
Europe,310
Asia,180
Africa,25
Oceania,15
</inpageplot>
```

From a template, where the data comes from a parameter:

```
{{#tag:inpageplot|{{{data}}}|type=line|title={{{title|}}}|smooth=yes}}
```

The data can come from anything that expands to CSV inside `{{#tag:}}`: template parameters, other templates, parser functions or queries.

### Errors

A tag that cannot be drawn is replaced by an error box that names the problem and, for data errors, the line in the tag where it was found, for example: "Chart error: Line 4: This line has 3 values, but the header row has 4 columns." The box uses MediaWiki's standard error message style. Nothing is drawn for that tag; the rest of the page is unaffected.

Pages with at least one such error are added to a hidden tracking category, "Pages with broken plots". All pages that use the tag are added to the hidden tracking category "Pages with plots". Both category names are interface messages, so each wiki can rename them.

### Migrating from Graph

There is no automatic conversion. Each `<graph>` chart must be rewritten as an `<inpageplot>` tag with its data copied in as CSV. Pages that still use `<graph>` can be found through Special:Search with `insource:"<graph"`. If the Graph extension is uninstalled, its tags show as plain text until they are rewritten.

## Using with Semantic MediaWiki

The main intended use is charts of live operational data kept in Semantic MediaWiki: a template runs an `#ask` query and passes its results to `{{#tag:inpageplot|…}}` as CSV, and content pages use the template. InPagePlots does not read SMW data itself; the query is expanded by MediaWiki before the tag sees it, like any other template content. This was tested on the development wiki with twelve data pages.

### Building the CSV from a query

A row template prints one CSV line per result:

```
<includeonly>"{{{1}}}",{{{2}}}
</includeonly><noinclude>One CSV row for an InPagePlots chart: label and value.</noinclude>
```

The chart template wraps the query in the tag, with the header row written first:

```
<includeonly>{{#tag:inpageplot|Item,Value
{{#ask:[[Category:InPagePlots test]]|?IPP value#-|format=template|template=InPagePlots CSV row|link=none|limit=50|searchlabel=}}
|type={{{type|bar}}}|title={{{title|}}}}}</includeonly>
```

What matters, as found in testing:

- **`format=template`** with a row template gives one line per result. Formats such as `plainlist` put all results on one line, and formats that output finished HTML cannot be read as CSV.
- **The newline at the end of the row template** separates the rows. It must sit inside `<includeonly>`.
- **Documentation outside `<noinclude>`** in the row template is repeated in every row and breaks the data. Text outside both `<includeonly>` and `<noinclude>` is included when the template is used.
- **`#-` on a number printout** (`?IPP value#-`) gives the plain number. Without it SMW may format numbers for display, for example with thousands separators, which the extension refuses.
- **`link=none`** gives page names as plain text instead of links.
- **Quoting the label** (`"{{{1}}}"`) keeps page names that contain commas in one field. A label that itself contains a double quote would still need escaping.
- **`limit`** must cover all the rows wanted; SMW's default limit is lower than many operational lists. The extension's own limits on series and values still apply.
- **`searchlabel=`** (empty) stops SMW adding a "further results" link after the last row.
- **SMW markers.** SMW wraps `format=template` results in `[[SMW::off]]` and `[[SMW::on]]` and removes them only later in parsing, after the tag has seen its body. The extension removes these two markers itself (see Technical design), so templates work as written. Before that was added, the same result needed `|import-annotation=true` on the query.

### Fresh charts when data changes

When a page that SMW reads from changes, every chart that uses that data must show the new values the next time it is viewed. As tested on meza:

- **InPagePlots caches nothing.** Each time a page is parsed, the query runs, the CSV is read and the chart data is written into the page HTML. The browser draws from that HTML; no chart data is stored or fetched elsewhere.
- **Meza turns off MediaWiki's parser cache** (`$wgParserCacheType = CACHE_NONE` in meza's `LocalSettings.php`). Every view parses the page again, so every view runs the query. This is what makes charts always current: changing a data page showed the new value on the very next view, with no purge.
- **Browsers get the new page.** In headless Chrome, opening the chart page again from another page, the Back and Forward buttons, and reload all showed the new value after a data page changed. A browser that revalidates its copy gets the full new page (HTTP 200), not "not modified" (304), because without the parser cache each view has a new modification time.
- **Cost.** Every view of a chart page re-runs its queries. This is acceptable for small wikis; it is a property of meza's configuration, not of the extension.

**If the parser cache is turned on**

A wiki that sets `$wgParserCacheType` to a real cache keeps parsed pages for `$wgParserCacheExpireTime` (30 days in meza). Editing a data page does not mark the chart pages that query it as changed, so they would show old data until they are edited, purged or expire. Such a wiki must also set:

- `$smwgEnabledQueryDependencyLinksStore = true;` (off on meza), so that SMW records which pages depend on which query results and re-renders them when the results change;
- a running job queue, because SMW does that re-rendering through jobs.

This combination has not been tested; it must be before such a wiki relies on it.

**Pages already open**

A chart page that is already open in a browser does not update by itself; new data appears when the page is reloaded or visited again. Charts that refresh on their own, for example for a wall display, are listed under "Candidates for later versions".

**HTTP caching on meza**

Meza's Apache configuration (`/etc/httpd/conf/httpd.conf`, the `Header set Cache-Control "max-age=3600, public, must-revalidate"` line) adds a second `Cache-Control` header to wiki pages, next to MediaWiki's own `max-age=0`. Chrome follows MediaWiki's header, as the tests above show, but the two headers contradict each other, and a browser or proxy that obeys the second could show a page up to an hour old. This is a meza configuration matter, recorded here because it affects how fresh charts are; it is to be looked into separately.

## Display and interaction

The same chart works on desktop and mobile; it adapts to the width it is given.

- The chart fills the width of its container and redraws when that width changes, for example when a phone is rotated or a sidebar is collapsed. Its height is the `height` attribute, except that a pie or donut chart with `slicelabels="yes"` grows taller when its labels need it.
- Tooltips show the category, series and value. They open on hover with a mouse and on tap on a touch screen.
- Clicking or tapping a legend entry hides or shows that series.
- When the chart is narrower than 600 pixels:
  - the legend becomes a single scrolling row;
  - category labels that do not fit are turned 45° and, if still too long, shortened with an ellipsis; the full label stays in the tooltip;
  - titles and labels use a smaller font;
  - pie and donut slices show only the labels that fit inside them, unless `slicelabels` says otherwise; the legend and tooltips still name every slice.
- Pie and donut slices are labelled with their share when `percent` is on (the default), and also with their value when `labels` is on.
- The data table is in a collapsible "Show data" section under the chart, collapsed by default. Editors can change this per chart with `table`, and administrators for the whole wiki.
- Without JavaScript, no chart is drawn and the data table is shown open in its place, with the title above it.
- `mode` decides whether a chart has the dark look. With `auto` it does when the page is dark. With `light` or `dark` it is the same on every page, and has a white or near-black background of its own where it differs from the page. Administrators set the default for the whole wiki.
- With the dark look, a chart's title, labels, legend, axes and tooltips turn light. With `auto` they follow the text colour of the page around the chart, in any skin, and change at once when the reader switches modes. The colours of bars, lines and slices stay as the editor set them, except that black and nearly black ones (no part above `#33`) show as light gray. Charts always print with dark text on white, whatever their mode.
- Printing uses the chart as drawn on screen; the data table prints if it is open. Charts that nobody has scrolled to yet are drawn when printing starts, so none prints blank. A chart wider than the paper is scaled down to fit, and a chart is not split over two sheets.

**Slice labels**

`slicelabels` decides whether the slices of a pie or donut chart are labelled:

| `slicelabels` | 600 pixels and wider | Narrower than 600 pixels |
| --- | --- | --- |
| `yes` | Every slice is labelled | Every slice is labelled |
| `auto` | Slices are labelled; a call-out that would still overlap another is left out | Only labels that fit inside their slice are shown; no call-outs |
| `no` | No labels | No labels |

`labelsinside` decides where the labels go:

| `labelsinside` | Placement |
| --- | --- |
| `yes` | Inside the slice. If the full label does not fit, only the share, or the value when `percent` is off. If that does not fit either, outside with a call-out |
| `auto` | Inside the slice if the full label fits, otherwise outside with a call-out |
| `no` | All outside, with call-outs |

- An inside label has the slice's name on one line and its numbers on the next, in black or white, whichever contrasts better with the slice. An outside label is one line, `Name: value (share)`, and wraps only when a slightly smaller disc would not leave room for it.
- With both `labels` and `percent` off, `slicelabels="yes"` shows the names only, and `auto` shows no labels.
- To make room for call-outs, the disc is drawn smaller, but not less than 160 pixels across, or less where the column is too narrow for that and the labels. If the labels still do not fit, `slicelabels="yes"` makes the chart taller than its `height`, up to 1200 pixels. `auto` never changes the height.
- A chart grows when it is drawn, as it is about to scroll into view, so the text below it can move.
- The fit is worked out again when the chart's width changes and when a slice is hidden or shown with the legend. It takes pulled-out slices and the donut's hole into account. A chart that has grown does not get shorter when a slice is hidden.

**Accessibility**

- The chart container has `role="img"` and an accessible name from `alt`, or else from the title and chart type, for example "Bar chart: Tickets closed per quarter".
- A short text description, generated on the server and linked to the chart with `aria-describedby`, names the series and categories (or slices), for example "2 series: Team A, Team B. 4 categories: Q1 2026, Q2 2026, Q3 2026, Q4 2026." Long lists are shortened. It is part of the page HTML, so it works without JavaScript and does not depend on the renderer. ECharts' own aria feature is not used.
- The data table is a proper HTML table with header cells and a caption, and is the full-detail alternative for screen-reader users.
- The default palette is chosen to be distinguishable with the common forms of colour blindness.

## Technical design

The extension is a thin PHP layer that reads and checks the tag, plus one JavaScript module that draws the chart in the browser.

**Processing pipeline**

1. The parser calls the tag handler with the tag's attributes and content.
2. `PlotParser` reads the CSV and attributes into a `PlotSpec`: a plain, renderer-independent description of the chart (type, options, categories, series and values). All validation happens here, and every error carries a message key and, where it applies, a line number.
3. The configured renderer turns the `PlotSpec` into HTML and declares the ResourceLoader modules it needs.
4. The parser output is cached in the parser cache like any other page content. Nothing is rendered on page view on the server.

The page syntax, the validation rules and `PlotSpec` belong to the extension, not to a renderer. A renderer may not accept anything that the parser refuses, and must support every option in this spec.

**Architecture for later growth**

The extension is built so that each kind of future change touches one place and needs no change to existing pages.

- **Chart-type registry.** Each chart type is a class implementing a `ChartType` interface: its name, the data layout it reads, the attributes it accepts, and its own validation. v1 registers `bar`, `line`, `area`, `pie` and `donut` through the `InPagePlotsChartTypes` extension attribute. A new type is a new class and a registry entry; the parser, the tag handler and the existing types do not change. Another extension can register types the same way.
- **Data-layout readers.** Reading the CSV is separate from interpreting it. One reader turns the tag body into rows and fields, handles quoting, separators, comments and reserved lines; layout classes (category layout, label-and-value layout) turn rows into series. A later layout, such as x–y pairs, is a new class.
- **Attribute schema.** Every attribute is declared once, with its name, value type, allowed range, default and the chart types it applies to. The parser validates against this schema, the attribute reference in the documentation is checked against it by a test, and a later VisualEditor form can be generated from it. Adding an attribute means adding a schema entry and the code that uses it.
- **Versioned `PlotSpec`.** `PlotSpec` carries a `version` field, `1` in v1. The version goes up whenever the meaning or shape of an existing field changes; adding an optional field does not change it. The browser code must draw every `PlotSpec` version it knows, and shows a "reload the page" message instead of failing for a newer one. This matters because the parser cache keeps old HTML, with old `PlotSpec` JSON, for weeks after an upgrade.
- **Client-side builders by chart type.** In the browser, each chart type has its own builder that turns a `PlotSpec` into the renderer's options, looked up by type. Shared parts (title, legend, axes, tooltip, formatting, narrow-width rules) are common helpers, not repeated per type.
- **Renderer interface.** See "Renderer interface and later renderers".
- **Reserved syntax.** Lines starting with `@` in the data block are reserved for later directives, and unknown attributes are errors, so later syntax can never collide with existing pages.

**Server side (PHP)**

- `extension.json` with manifest version 2, loaded by `wfLoadExtension( 'InPagePlots' )`, declaring `"requires": { "MediaWiki": ">= 1.43.0" }` and Richard Evans as author.
- A handler for the `ParserFirstCallInit` hook registers the `<inpageplot>` tag.
- `PlotParser` reads the attributes and the CSV, applies the limits from configuration, and returns a `PlotSpec` or a list of errors.
- `PlotSpec` is an immutable value object with a `version` field and a `toArray()` method that gives a JSON-safe array. Every text value in it is plain text; nothing in it is HTML.
- `ChartType` is the chart-type interface; `BarChart`, `LineChart`, `AreaChart`, `PieChart` and `DonutChart` implement it, and `ChartTypeRegistry` looks them up by name.
- `CsvReader` reads the tag body into rows; `CategoryLayout` and `LabelValueLayout` turn rows into series. `CsvReader` first removes the `[[SMW::off]]` and `[[SMW::on]]` markers that Semantic MediaWiki puts around some query results, because they would otherwise reach the tag body before MediaWiki removes them.
- `AttributeSchema` holds the declaration of every attribute.
- `PlotRenderer` is the renderer interface, with one method that takes a `PlotSpec` and the `ParserOutput` and returns HTML.
- `EChartsRenderer` is the v1 renderer. It outputs:
  - a container `div` with `role="img"`, the accessible name and the `PlotSpec` as JSON in a `data-inpageplots` attribute;
  - the data table, built with MediaWiki's `Html` class so every value is escaped;
  - the `ext.inPagePlots` module and the `ext.inPagePlots.styles` style module.
- `RendererFactory` picks the renderer named by `$wgInPagePlotsRenderer` from the `InPagePlotsRenderers` extension attribute, which maps names to classes. A later renderer registers itself there, from this extension or a separate one.
- The tag handler adds the tracking categories through `ParserOutput` and core's tracking-category support.
- No API module, no special page, no database schema, no maintenance scripts.

**Client side (JavaScript)**

- One ResourceLoader module, `ext.inPagePlots`, added only to pages that contain a chart. It contains the bundled ECharts build and the extension's own code, and exports `registerBuilder( type, build )` for chart types added by other extensions. Each chart container also lists the extra modules its chart type needs, from `ChartType::getClientModules()`, in a `data-inpageplots-modules` attribute; the chart is drawn once they are loaded.
- One style module, `ext.inPagePlots.styles`, loaded with the page so that space is reserved for each chart before the script runs and the page does not jump.
- On page load, and on `wikipage.content` for previews and dynamically loaded content, the module finds every chart container, reads its `PlotSpec` and builds an ECharts option object from it.
- The option object is built only from `PlotSpec` fields, field by field. Editor text is never passed to ECharts as a formatter template, rich-text markup or HTML. Tooltip and label contents are built by the extension's own formatter functions, which escape all text with `mw.html.escape()`.
- Charts are drawn with ECharts' SVG renderer, which keeps them sharp at any zoom level and in print.
- An `IntersectionObserver` delays drawing each chart until it is about to scroll into view, so long pages with many charts stay fast. A `beforeprint` listener draws the rest at once, without animation. A chart type from another extension prints this way only if its modules are already loaded.
- A `ResizeObserver` on each container calls ECharts' `resize()`, and applies the narrow-width layout below 600 pixels.
- `pieLabels.js` works out where each slice label goes, how it wraps, and the size of the disc and chart, and hands ECharts finished positions; ECharts' own label arrangement is not used. A builder can ask for a taller chart through `ctx.setHeight()`.
- Numbers in labels and tooltips are formatted for the user's interface language with `Intl.NumberFormat`.

**ECharts**

- Apache ECharts, Apache-2.0 licence, at the current stable release when the code is written, pinned to an exact version.
- A custom build containing only the bar, line and pie charts, the grid, legend, title and tooltip components, label layout, and the SVG renderer, bundled in `resources/lib/echarts/` with the licence and NOTICE files of ECharts, ZRender and tslib. v1 pins ECharts 6.1.0; the build is about 570 KB, or about 200 KB compressed. The build script is kept in `scripts/echarts/` so the bundle can be rebuilt and checked; `build/` holds the shared CI configuration, as in BasicImageEditor.
- Never loaded from a CDN.
- Kept behind the `ext.inPagePlots` module and one JavaScript file that builds the option object, so it can be upgraded or replaced without touching the PHP side.

**Repository layout**

```
InPagePlots/
  extension.json
  includes/        Hooks, PlotParser, PlotSpec, AttributeSchema, CsvReader
  includes/ChartType/   ChartType, ChartTypeRegistry, BarChart, LineChart, AreaChart, PieChart, DonutChart
  includes/Layout/      CategoryLayout, LabelValueLayout
  includes/Renderer/    PlotRenderer, RendererFactory, EChartsRenderer
  resources/       chart module, styles
  resources/lib/   ECharts build
  scripts/echarts/ ECharts build script
  build/           docker-compose-ci, a git submodule, as in BasicImageEditor
  i18n/            en.json, qqq.json
  tests/           phpunit/, parser/, node-qunit/, e2e/
  docs/            specification and development notes
  README.md, COPYING
```

**Licence and translation**

- GPL-2.0-or-later, the same as MediaWiki core.
- All interface text, error messages and tracking category names are in message files so they can be translated through translatewiki.net.

## Configuration

The extension works with no configuration; these optional settings in `LocalSettings.php` adjust it.

| Setting | Default | Purpose |
| --- | --- | --- |
| `$wgInPagePlotsRenderer` | `'echarts'` | Which renderer draws charts. v1 has only `'echarts'`. |
| `$wgInPagePlotsMaxPlotsPerPage` | `50` | Charts drawn on one page; further tags show an error |
| `$wgInPagePlotsMaxDataPoints` | `5000` | Values allowed in one chart (categories × series) |
| `$wgInPagePlotsMaxSeries` | `20` | Series allowed in one chart (slices for pie) |
| `$wgInPagePlotsMaxInputSize` | `100000` | Bytes allowed between one pair of tags |
| `$wgInPagePlotsPalette` | colour-blind-safe palette of 8 colours | Default series colours, as a list of `#rrggbb` values |
| `$wgInPagePlotsDefaultHeight` | `400` | Height in pixels when a tag gives none |
| `$wgInPagePlotsDataTable` | `'collapsed'` | Default for the `table` attribute: `collapsed`, `open` or `none` |
| `$wgInPagePlotsDefaultMode` | `'auto'` | Default for the `mode` attribute: `auto`, `light` or `dark` |
| `$wgInPagePlotsDefaultSliceLabels` | `'auto'` | Default for the `slicelabels` attribute: `yes`, `no` or `auto` |
| `$wgInPagePlotsDefaultLabelsInside` | `'auto'` | Default for the `labelsinside` attribute: `yes`, `no` or `auto` |

The last two also accept `true` and `false` for `yes` and `no`; any other value counts as `auto`. `$wgInPagePlotsDefaultLabelsInside = 'no'` puts all slice labels outside, as before these attributes existed.

Changing `$wgInPagePlotsRenderer` or the palette takes effect on a page when its parser cache entry is renewed; pages can be purged to apply it at once.

## Renderer interface and later renderers

The renderer setting exists so that the way charts are drawn can change without changing how they are written.

- A renderer receives a validated `PlotSpec` and returns HTML. It must draw every chart type and option in this spec, and must not add page syntax of its own.
- A renderer that draws on the server must output an image with the same accessible name and the same data table as the ECharts renderer.
- The intended v2 candidate is an `'r'` renderer: the extension writes the `PlotSpec` as data and passes it to a fixed ggplot2 script run through MediaWiki's Shellbox, the sandbox that Extension:Score uses for LilyPond. The resulting SVG is stored and reused by a hash of the `PlotSpec`. Administrators, not editors, would maintain the R styles. Editors would never write R code.
- Nothing in v1 depends on R or Shellbox.
- Known debt, accepted: a server-side renderer outputs a static image, so it cannot provide tooltips, legend toggling or the narrow-width layout, and some options, such as `y2` and `smooth`, may only be approximated in ggplot2. The requirement that a renderer support every option will be relaxed for such renderers when one is designed.

## Risks and known limitations

None of these block v1, but each needs to be stated in the documentation.

| Item | Effect | Handling in v1 |
| --- | --- | --- |
| No Graph compatibility | Existing `<graph>` charts are not converted | Stated in the documentation; search query for finding them given in Usage |
| Data only in the tag | The same data cannot be shared by several pages except through templates | By design; templates and `{{#tag:}}` documented |
| Script size | The ECharts build is several hundred kilobytes before compression | Custom build with only the needed parts; loaded only on pages with a chart; cached by the browser |
| Drawn in the browser | Search engines, page previews and exports to PDF without JavaScript see the data table, not the chart | Data table always present in the HTML |
| Dense charts on phones | Many series or dozens of categories can be hard to read on a small screen | Narrow-width layout rules; data table; documented |
| Many labelled slices | `slicelabels="yes"` with many slices makes a tall chart, and past 1200 pixels labels can still overlap | Chart grows only for `yes`; documented |
| Categories only | Dates in the first column are not spaced by time, so uneven intervals look even | Documented; time axes listed for a later version |
| VisualEditor | VisualEditor shows the tag as a block it cannot edit visually; it must be edited in source mode | Documented; VisualEditor support listed for a later version |
| Dark mode | Bars, lines and slices keep their colours on a dark page, and a dark one can be hard to see | Text and axes follow the page, and black shows as light gray; dark palettes listed for a later version |
| Many charts on one page | Each chart costs browser memory and drawing time | Per-page chart limit; charts below the visible area are drawn when they scroll into view |
| Licence of the bundled library | ECharts is Apache-2.0, which is compatible with GPL-3.0 but not GPL-2.0-only | The extension is GPL-2.0-or-later, so it can be combined and distributed under GPL-3.0; stated in README and COPYING |
| Server-side renderer fit | A later R renderer cannot match interactive behaviour and may only approximate `y2` and `smooth` | Accepted as known debt; to be settled when that renderer is designed |
| Cached old output | After an upgrade, cached pages carry `PlotSpec` JSON from the earlier version | `PlotSpec` version field; the browser code draws all known versions |
| Stale SMW data with a parser cache | On a wiki with the parser cache on, charts fed by queries can show old data for up to the cache lifetime | Meza has the parser cache off; otherwise `$smwgEnabledQueryDependencyLinksStore` and a job queue are required (see "Using with Semantic MediaWiki") |
| Conflicting Cache-Control headers on meza | A browser or proxy obeying meza's `max-age=3600` could show a page up to an hour old | Chrome tested fresh; to be looked into in meza's configuration |
| ECharts upgrades | A new ECharts major version may change option names or defaults | Version pinned; option building isolated in one file; acceptance tests rerun on every upgrade |

## Testing and acceptance criteria

Version 1 is done when every item below passes on MediaWiki 1.43 LTS and on the current stable release, each with the Chameleon and Vector 2022 skins, in the desktop browsers listed above, and for display items also in mobile Safari and Chrome. Every item that a browser can check is checked by the headless browser walkthrough (see "Headless browser testing" below), and the walkthrough passes in full.

**Acceptance criteria**

- [ ] Each example in the Usage section draws the chart described.
- [ ] Grouped, stacked and 100 % stacked bars draw correctly, vertical and horizontal.
- [ ] Line and area charts draw correctly with `smooth` and `markers` on and off; stacked and 100 % stacked areas add up as expected.
- [ ] A bar chart with `lines` and `y2` draws the named series as lines against the right-hand axis.
- [ ] Pie and donut charts draw, with share percentages in tooltips and labels; `hole` changes the donut's ring.
- [ ] `explode` pulls out the named slices by `explodeoffset`; an unknown slice label is refused with an error.
- [ ] `start` and `direction` rotate the first slice to the given angle and order the rest in the given direction.
- [ ] `slicelabels="yes"` labels every slice, on desktop and at phone width, with no label cut off or overlapping another; the chart grows when needed. `no` shows no labels. `auto` shows no call-outs below 600 pixels.
- [ ] `labelsinside="yes"` puts labels inside the slices, shortens those that do not fit, and calls out the rest; `no` calls out all of them; `auto` calls out the ones whose full label does not fit.
- [ ] Inside labels stay readable on light and dark slices, in the dark look and in print; pulled-out slices take their labels with them.
- [ ] Hiding a slice with the legend places the remaining labels anew.
- [ ] `shadow` draws a soft shadow under the slices, in the SVG output and in print.
- [ ] Comment lines starting with `#` are ignored; a line starting with `@` is refused as reserved; quoted labels starting with `#` or `@` are accepted.
- [ ] Every `PlotSpec` carries `version: 1`; a `PlotSpec` with a higher version shows the "reload the page" message instead of an error in the console.
- [ ] A chart type registered from outside the extension (in v1: from a PHPUnit test) is parsed, validated with its own attribute and drawn by its own builder, without any change to the extension's own code.
- [ ] Empty cells leave gaps in lines and missing bars, and do not break the chart.
- [ ] Every attribute in the Attributes table changes the chart as described.
- [ ] Each kind of invalid input shows an error box with a clear message and line number, and adds the page to "Pages with broken plots".
- [ ] An unknown attribute and an unknown series name are each reported as errors.
- [ ] The per-page, data-point, series and input-size limits are enforced with an error naming the limit.
- [ ] Text containing `<script>`, HTML tags, `{a}`-style formatter templates and `javascript:` appears as literal text in titles, labels, tooltips and the data table, and is never run.
- [ ] The chart works through `{{#tag:inpageplot|…}}` in a template.
- [ ] A chart fed by an SMW `#ask` through a template draws, and shows a changed data page's new value on the next view without a purge.
- [ ] The chart appears in "Show preview" and after the page is saved.
- [ ] With JavaScript turned off, the data table is shown open in place of the chart.
- [ ] The chart redraws correctly after the browser window is resized and after a phone is rotated.
- [ ] At phone width the legend scrolls, long category labels are turned or shortened, and tooltips open on tap.
- [ ] A screen reader announces the chart's name and can reach the data table.
- [ ] A page with 50 charts of 100 values each loads and scrolls without noticeable delay on a current phone.
- [ ] No request is made to any host other than the wiki's own when a page with charts loads.

**Automated tests**

- PHPUnit: CSV reading, including quoting, separators, empty cells, comments, reserved lines and malformed rows; the chart-type registry; the attribute schema matching the documented attribute table; each attribute and its validation; each limit; `PlotSpec` contents; renderer selection; escaping in the data table.
- PHPUnit integration tests of whole pages: tag output for valid charts, error output for invalid ones, tracking categories. Error boxes, the per-page limit and the chart numbering are tested with both the legacy parser and Parsoid. (These replace the parser test file: the markup of core's error box differs between MediaWiki versions, and parser tests compare it exactly.)
- QUnit: building the ECharts option object from a `PlotSpec` for each chart type and option; the narrow-width layout rules; number formatting; escaping in tooltips and labels.
- Code style: MediaWiki's standard PHP and JavaScript lint configurations.
- Browser walkthrough (`tests/e2e/`): headless Chromium through Playwright, against a wiki with the test pages in `tests/e2e/pages/`. It checks the acceptance criteria that need a browser, on Chameleon and Vector 2022, in iPhone and Android phone emulation, without JavaScript, and with fifty charts on a phone with the CPU slowed 4×. It saves nothing to the wiki.

**Headless browser testing (required)**

The tests above that run in Node check the code in isolation, with MediaWiki's browser environment stood in for. Only a real browser loading a real wiki page shows whether charts are actually drawn: that ResourceLoader delivers and runs the module, that the chart HTML, styles and script fit together in the skin, and that what the reader sees matches the data. The walkthrough found a bug that every other test passed: a missing module dependency meant no chart was drawn on any real page.

- **Required, not optional.** No change is finished, and no release is tagged, until the browser walkthrough passes in full against a wiki running the changed code. This applies to every change to PHP, JavaScript, styles, messages, `extension.json` or the bundled ECharts build.
- **Against the real wiki setup.** The walkthrough runs against a wiki with the extension installed the way it will be used (on the development VM, meza with Semantic MediaWiki), with the test pages from `tests/e2e/pages/` in place, after PHP-FPM has been reloaded and the page purged. It loads pages over HTTP like a reader, not through a test harness.
- **New behaviour gets a browser check.** A change that adds or alters something a reader can see or do adds a check for it to the walkthrough, as well as unit tests.
- **Screenshots are looked at.** The checks confirm the chart state and page markup; they do not judge whether a chart looks right. The screenshots the walkthrough saves (desktop, phone, print, no JavaScript) are reviewed by a person after any change that affects drawing or layout.
- **Limits.** Headless Chromium does not stand in for Safari, Firefox or Edge, for real phones, or for a screen reader. Those remain manual checks before 1.0.0 (see the status below). Playwright can also drive Firefox and WebKit, which may be added to the walkthrough later where the VM can run them.

**Status on Dec 21, 2026**

On MediaWiki 1.43, every automated test and all 51 walkthrough checks pass, covering the acceptance criteria except those below. The checkboxes stay open until the current stable release has been tested too.

- Not yet covered: real Safari (WebKit), Firefox and Edge, real phones (phone emulation in Chromium only), and a real screen reader (only the markup it relies on is checked).
- The walkthrough found one bug that the other tests could not: the script module declared a dependency on a module that does not exist, so no chart was drawn on a real wiki. It is fixed.

**Status on Dec 29, 2026**

`slicelabels` and `labelsinside` are built. On MediaWiki 1.43, every automated test and all 83 walkthrough checks pass, 29 of them for slice labels, at desktop width, on an emulated iPhone 13 and at 320 pixels. The current stable release has not been tested with them yet.

**Version 0.1.1, Dec 29, 2026**

Fixes the chart count under Parsoid, the default parser from MediaWiki 1.47. The count was kept in the `ParserOutput`, which Parsoid replaces for every tag, so every chart's description had the same ID and the per-page limit was never applied. It is now kept per parser and restarted when the parser starts a new page.

- MediaWiki 1.43.15 (meza, Semantic MediaWiki, Chameleon and Vector 2022): PHPUnit and all 85 walkthrough checks pass. All but the fifty-chart checks were also run, and pass, with pages rendered by Parsoid.
- MediaWiki 1.47.2: PHPUnit passes, and so do the desktop, slice label, no-JavaScript, version and escaping parts of the walkthrough, on Vector 2022 with a stand-in for the SMW query. Not yet tested there: Semantic MediaWiki itself and Chameleon.

## Publishing

Publishing needs a public GitHub repository and a page on mediawiki.org.

**Decisions**

- Development happens on the meza development VM; code is pushed to GitHub when v1 is accepted.
- Code is hosted on GitHub.
- Richard Evans is named as author and maintainer in `extension.json`.
- v1 supports MediaWiki 1.43 LTS and the current stable release at the time of 1.0.0.

**Development**

- The extension is developed in place in `extensions/InPagePlots` on the VM, in its own git repository, and loaded through `/opt/conf-meza/public/postLocalSettings.d/InPagePlots.php` until it is on GitHub; it then moves to an entry in `MezaLocalExtensions.yml`, like BasicImageEditor.
- Meza turns off PHP's `opcache.validate_timestamps`, so PHP-FPM must be reloaded (`sudo systemctl reload php-fpm`) before changed PHP code is seen by the web server.
- Node.js 24 LTS is installed on the VM from Rocky's AppStream for the ECharts build, ESLint, the message checker and QUnit. Whether meza should install Node.js is to be decided after v1.
- The development tooling follows BasicImageEditor: `composer.json`, `package.json`, `Makefile` and the `build/` docker-compose-ci submodule. Tests run natively on the VM against MediaWiki 1.43; the current stable release is covered by GitHub Actions once the code is pushed.
- `mediawiki/mediawiki-codesniffer` is 51.0.2, not BasicImageEditor's 45.0.0: Composer now refuses 45.0.0 because the PHP_CodeSniffer release it requires has a security advisory, and 52.x needs PHP 8.3.

**Publishing checklist**

- [ ] Confirm on mediawiki.org that no extension named InPagePlots exists.
- [ ] Create the public GitHub repository https://github.com/revansx/mediawiki-extensions-InPagePlots with README and COPYING, including the ECharts licence notice.
- [ ] Create `Extension:InPagePlots` on mediawiki.org with the extension infobox, installation steps, the syntax and attribute reference, settings, supported MediaWiki versions and the limitations listed above.
- [ ] Tag release 1.0.0.
- [ ] Optionally register with translatewiki.net for translations.
- [ ] Optionally propose the extension for meza's `MezaCoreExtensions.yml`.

**Candidates for later versions**

- A server-side `'r'` renderer using R and ggplot2 through Shellbox, with administrator-maintained styles.
- Time and numeric x axes, scatter charts, logarithmic axes.
- Reference lines, shaded ranges and annotations.
- Dark-mode palettes for the bars, lines and slices.
- VisualEditor support with a form for the chart options.
- Download of a chart as PNG or SVG.
- Charts that refresh on their own while a page is open, for live operational displays.
