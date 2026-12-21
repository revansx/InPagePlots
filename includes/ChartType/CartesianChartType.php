<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

use MediaWiki\Extension\InPagePlots\Layout\CategoryLayout;
use MediaWiki\Extension\InPagePlots\Layout\DataLayout;
use MediaWiki\Extension\InPagePlots\PlotException;

/**
 * Charts with a category axis and one or two value axes.
 */
abstract class CartesianChartType extends AbstractChartType {

	/** Attributes every chart with axes accepts */
	public const AXIS_ATTRIBUTES = [
		'xlabel', 'ylabel', 'ymin', 'ymax', 'y2', 'y2label', 'y2min', 'y2max',
	];

	public function getLayout(): DataLayout {
		return new CategoryLayout();
	}

	public function getAttributeNames(): array {
		return array_merge( self::COMMON_ATTRIBUTES, self::AXIS_ATTRIBUTES, $this->getTypeAttributes() );
	}

	/**
	 * Attributes this chart type accepts beyond the common and axis ones.
	 *
	 * @return string[]
	 */
	abstract protected function getTypeAttributes(): array;

	public function validate( array $options, array $data ): void {
		$names = array_column( $data['series'], 'name' );
		$this->checkNamesExist( 'y2', $options['y2'], $names, 'inpageplots-error-unknown-series' );
		if ( $options['y2'] && count( array_diff( $names, $options['y2'] ) ) === 0 ) {
			throw new PlotException( 'inpageplots-error-y2-all' );
		}
		$this->checkRange( $options, 'ymin', 'ymax' );
		$this->checkRange( $options, 'y2min', 'y2max' );
	}
}
