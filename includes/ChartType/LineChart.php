<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

/**
 * Lines, straight or smoothed, with or without markers.
 */
class LineChart extends CartesianChartType {

	public function getName(): string {
		return 'line';
	}

	protected function getTypeAttributes(): array {
		return [ 'smooth', 'markers' ];
	}
}
