<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

use Wikimedia\ObjectFactory\ObjectFactory;

/**
 * The chart types available on this wiki, by name, from the
 * InPagePlotsChartTypes extension attribute.
 */
class ChartTypeRegistry {

	/** @var array name => ObjectFactory spec or ChartType */
	private array $specs;
	private ObjectFactory $objectFactory;
	/** @var ChartType[] */
	private array $instances = [];

	/**
	 * @param array $specs name => ObjectFactory spec, or a ChartType instance
	 * @param ObjectFactory $objectFactory
	 */
	public function __construct( array $specs, ObjectFactory $objectFactory ) {
		$this->specs = array_change_key_case( $specs, CASE_LOWER );
		$this->objectFactory = $objectFactory;
	}

	public function get( string $name ): ?ChartType {
		$name = strtolower( $name );
		if ( !isset( $this->specs[$name] ) ) {
			return null;
		}
		if ( !isset( $this->instances[$name] ) ) {
			$spec = $this->specs[$name];
			$this->instances[$name] = $spec instanceof ChartType
				? $spec
				: $this->objectFactory->createObject( $spec, [ 'assertClass' => ChartType::class ] );
		}
		return $this->instances[$name];
	}

	/**
	 * @return string[]
	 */
	public function getNames(): array {
		return array_keys( $this->specs );
	}
}
