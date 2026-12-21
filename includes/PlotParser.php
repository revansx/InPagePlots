<?php

namespace MediaWiki\Extension\InPagePlots;

use MediaWiki\Extension\InPagePlots\ChartType\ChartType;
use MediaWiki\Extension\InPagePlots\ChartType\ChartTypeRegistry;

/**
 * Reads a tag's attributes and body into a PlotSpec. All validation
 * happens here; nothing a renderer receives can be invalid.
 */
class PlotParser {

	public const DEFAULT_TYPE = 'bar';

	private ChartTypeRegistry $chartTypes;
	private AttributeSchema $schema;
	private CsvReader $csvReader;
	private array $limits;
	private array $palette;

	/**
	 * @param ChartTypeRegistry $chartTypes
	 * @param AttributeSchema $schema
	 * @param array $limits maxDataPoints, maxSeries, maxInputSize
	 * @param string[] $palette Default series colours
	 */
	public function __construct(
		ChartTypeRegistry $chartTypes,
		AttributeSchema $schema,
		array $limits,
		array $palette
	) {
		$this->chartTypes = $chartTypes;
		$this->schema = $schema;
		$this->csvReader = new CsvReader();
		$this->limits = $limits;
		$this->palette = $palette;
	}

	/**
	 * @param string $input Tag body, with any newline right after the opening tag removed
	 * @param array $args Tag attributes as given
	 * @return PlotSpec
	 * @throws PlotException
	 */
	public function parse( string $input, array $args ): PlotSpec {
		$size = strlen( $input );
		if ( $size > $this->limits['maxInputSize'] ) {
			throw new PlotException( 'inpageplots-error-input-too-large',
				[ $size, $this->limits['maxInputSize'] ] );
		}

		$args = array_change_key_case( $args, CASE_LOWER );
		$typeName = strtolower( trim( $args['type'] ?? self::DEFAULT_TYPE ) );
		unset( $args['type'] );
		$chartType = $this->chartTypes->get( $typeName );
		if ( !$chartType ) {
			throw new PlotException( 'inpageplots-error-unknown-type',
				[ $typeName, implode( ', ', $this->chartTypes->getNames() ) ] );
		}

		$options = $this->readOptions( $chartType, $args );
		$layout = $chartType->getLayout();
		$rows = $this->csvReader->read( $input, $options['separator'] );
		$data = $layout->read( $rows );

		$series = $layout->countSeries( $data );
		if ( $series > $this->limits['maxSeries'] ) {
			throw new PlotException( 'inpageplots-error-too-many-series',
				[ $series, $this->limits['maxSeries'] ] );
		}
		$values = $layout->countValues( $data );
		if ( $values > $this->limits['maxDataPoints'] ) {
			throw new PlotException( 'inpageplots-error-too-many-points',
				[ $values, $this->limits['maxDataPoints'] ] );
		}

		$chartType->validate( $options, $data );
		return new PlotSpec( $chartType->getName(), $options, $data );
	}

	/**
	 * Every attribute the chart type accepts, from the tag or its default.
	 *
	 * @param ChartType $chartType
	 * @param array $args Lower-case attribute names, without type
	 * @return array
	 * @throws PlotException
	 */
	private function readOptions( ChartType $chartType, array $args ): array {
		$schema = $this->schema->withAdded( $chartType->getOwnAttributes() );
		$accepted = $chartType->getAttributeNames();
		foreach ( $args as $name => $unused ) {
			if ( !in_array( $name, $accepted, true ) || !$schema->get( $name ) ) {
				throw new PlotException( 'inpageplots-error-unknown-attribute',
					[ (string)$name, $chartType->getName() ] );
			}
		}

		$overrides = $chartType->getDefaultOverrides();
		$options = [];
		foreach ( $accepted as $name ) {
			$definition = $schema->get( $name );
			if ( !$definition ) {
				continue;
			}
			$options[$name] = array_key_exists( $name, $args )
				? $schema->coerce( $definition, (string)$args[$name] )
				: ( array_key_exists( $name, $overrides ) ? $overrides[$name] : $definition->default );
		}
		if ( array_key_exists( 'colors', $options ) && !$options['colors'] ) {
			$options['colors'] = $this->palette;
		}
		return $options;
	}
}
