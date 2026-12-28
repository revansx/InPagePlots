<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

use MediaWiki\Extension\InPagePlots\PlotException;

/**
 * Shared defaults and checks for chart types.
 */
abstract class AbstractChartType implements ChartType {

	/** Attributes every chart type accepts */
	public const COMMON_ATTRIBUTES = [
		'title', 'subtitle', 'height', 'legend', 'colors', 'labels', 'unit',
		'decimals', 'separator', 'alt', 'table', 'mode',
	];

	public function getOwnAttributes(): array {
		return [];
	}

	public function getDefaultOverrides(): array {
		return [];
	}

	public function validate( array $options, array $data ): void {
	}

	public function getLabelMessageKey(): string {
		return 'inpageplots-type-' . $this->getName();
	}

	public function getClientModules(): array {
		return [];
	}

	/**
	 * Each name in a list attribute must be one of the given names.
	 *
	 * @param string $attribute
	 * @param string[] $listed
	 * @param string[] $known
	 * @param string $messageKey
	 * @throws PlotException
	 */
	protected function checkNamesExist( string $attribute, array $listed, array $known, string $messageKey ): void {
		foreach ( $listed as $name ) {
			if ( !in_array( $name, $known, true ) ) {
				throw new PlotException( $messageKey, [ $attribute, $name ] );
			}
		}
	}

	/**
	 * When both ends of a range are given, the lower must be less.
	 *
	 * @param array $options
	 * @param string $min
	 * @param string $max
	 * @throws PlotException
	 */
	protected function checkRange( array $options, string $min, string $max ): void {
		if ( $options[$min] !== null && $options[$max] !== null && $options[$min] >= $options[$max] ) {
			throw new PlotException( 'inpageplots-error-range', [ $min, $max ] );
		}
	}
}
