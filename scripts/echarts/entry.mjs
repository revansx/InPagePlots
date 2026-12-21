/*
 * Entry point for the custom Apache ECharts build bundled in
 * resources/lib/echarts/. Only the parts InPagePlots uses are included.
 * Rebuild with `npm run build:echarts`.
 */
import { use } from 'echarts/core';
import { BarChart, LineChart, PieChart } from 'echarts/charts';
import {
	GridComponent,
	LegendComponent,
	TitleComponent,
	TooltipComponent
} from 'echarts/components';
import { LabelLayout } from 'echarts/features';
import { SVGRenderer } from 'echarts/renderers';

use( [
	BarChart,
	LineChart,
	PieChart,
	GridComponent,
	LegendComponent,
	TitleComponent,
	TooltipComponent,
	LabelLayout,
	SVGRenderer
] );

export { init, getInstanceByDom, version } from 'echarts/core';
