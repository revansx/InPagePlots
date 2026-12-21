<?php

namespace MediaWiki\Extension\InPagePlots\Renderer;

use MediaWiki\Extension\InPagePlots\ChartType\ChartType;
use MediaWiki\Extension\InPagePlots\PlotSpec;
use MediaWiki\Parser\Parser;

/**
 * Draws a validated chart. A renderer must draw every chart type and option
 * in the specification and must not add page syntax of its own. Renderers
 * are registered by name through the InPagePlotsRenderers extension
 * attribute and chosen with $wgInPagePlotsRenderer.
 */
interface PlotRenderer {

	/**
	 * @param PlotSpec $spec
	 * @param ChartType $chartType
	 * @param Parser $parser For messages and to add modules to the output
	 * @param int $index Position of this chart on the page, counted from 1
	 * @return string HTML
	 */
	public function render( PlotSpec $spec, ChartType $chartType, Parser $parser, int $index ): string;
}
