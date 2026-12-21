<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

/**
 * Filled lines, overlapping, stacked or 100 % stacked.
 */
class AreaChart extends CartesianChartType {

	public function getName(): string {
		return 'area';
	}

	protected function getTypeAttributes(): array {
		return [ 'stacked', 'smooth', 'markers' ];
	}

	public function getDefaultOverrides(): array {
		return [ 'markers' => false ];
	}
}
