# Apache ECharts (custom build)

`echarts.js` is a custom, minified build of [Apache ECharts](https://echarts.apache.org/)
containing only what InPagePlots uses: the bar, line and pie charts, the grid,
legend, title and tooltip components, label layout, and the SVG renderer.

- Apache ECharts: Apache-2.0, see `LICENSE` and `NOTICE`
- ZRender, the drawing library ECharts uses: BSD-3-Clause, see `LICENSE-zrender`
- tslib: 0BSD, see `LICENSE-tslib`

The version is pinned in the extension's `package.json`. To rebuild:

```sh
npm install
npm run build:echarts
```

The build is defined by `scripts/echarts/entry.mjs` and `scripts/echarts/build.js`.
Never load ECharts from a CDN.
