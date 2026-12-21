<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

/**
 * A ring divided into slices.
 */
class DonutChart extends PieChart {

	public function getName(): string {
		return 'donut';
	}

	public function getAttributeNames(): array {
		return array_merge( parent::getAttributeNames(), [ 'hole' ] );
	}
}
