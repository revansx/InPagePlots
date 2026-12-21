<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

/**
 * Vertical or horizontal bars; grouped, stacked or 100 % stacked. Some
 * series can be drawn as lines, and some plotted against a second value
 * axis: on the right, or along the top when the bars are horizontal.
 */
class BarChart extends CartesianChartType {

	public function getName(): string {
		return 'bar';
	}

	protected function getTypeAttributes(): array {
		return [ 'stacked', 'horizontal', 'lines' ];
	}

	public function validate( array $options, array $data ): void {
		parent::validate( $options, $data );
		$names = array_column( $data['series'], 'name' );
		$this->checkNamesExist( 'lines', $options['lines'], $names, 'inpageplots-error-unknown-series' );
	}
}
