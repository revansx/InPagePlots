<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

use MediaWiki\Extension\InPagePlots\Layout\DataLayout;
use MediaWiki\Extension\InPagePlots\Layout\LabelValueLayout;

/**
 * A disc divided into slices.
 */
class PieChart extends AbstractChartType {

	public const PIE_ATTRIBUTES = [
		'percent', 'slicelabels', 'labelsinside', 'explode', 'explodeoffset', 'start', 'direction', 'shadow',
	];

	public function getName(): string {
		return 'pie';
	}

	public function getLayout(): DataLayout {
		return new LabelValueLayout();
	}

	public function getAttributeNames(): array {
		return array_merge( self::COMMON_ATTRIBUTES, self::PIE_ATTRIBUTES );
	}

	public function getDefaultOverrides(): array {
		return [ 'legend' => 'right' ];
	}

	public function validate( array $options, array $data ): void {
		$labels = array_column( $data['items'], 'label' );
		$this->checkNamesExist( 'explode', $options['explode'], $labels, 'inpageplots-error-unknown-slice' );
	}
}
