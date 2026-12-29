<?php

namespace MediaWiki\Extension\InPagePlots;

/**
 * Every tag attribute, declared once. The parser validates against this
 * schema; chart types say which of its attributes they accept and may
 * declare attributes of their own.
 */
class AttributeSchema {

	private const NUMBER_PATTERN = '/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/';

	private const YES_NO_AUTO = [ 'yes', 'no', 'auto' ];

	/** @var AttributeDefinition[] */
	private array $definitions = [];

	/**
	 * @param AttributeDefinition[] $definitions
	 */
	public function __construct( array $definitions = [] ) {
		foreach ( $definitions as $definition ) {
			$this->add( $definition );
		}
	}

	/**
	 * The attributes of InPagePlots v1.
	 *
	 * @param int $defaultHeight
	 * @param string $defaultTable
	 * @param string $defaultMode
	 * @param mixed $defaultSliceLabels yes, no or auto, as configured
	 * @param mixed $defaultLabelsInside yes, no or auto, as configured
	 * @return self
	 */
	public static function newCore(
		int $defaultHeight, string $defaultTable, string $defaultMode = 'auto',
		mixed $defaultSliceLabels = 'auto', mixed $defaultLabelsInside = 'auto'
	): self {
		$d = static fn ( string $name, string $kind, ...$rest ) => new AttributeDefinition( $name, $kind, ...$rest );
		return new self( [
			// Common to all chart types
			$d( 'title', AttributeDefinition::TEXT ),
			$d( 'subtitle', AttributeDefinition::TEXT ),
			$d( 'height', AttributeDefinition::INT, $defaultHeight, [], 150, 1200 ),
			$d( 'legend', AttributeDefinition::ENUM, 'bottom', [ 'top', 'bottom', 'left', 'right', 'none' ] ),
			$d( 'colors', AttributeDefinition::COLORS ),
			$d( 'labels', AttributeDefinition::BOOL, false ),
			$d( 'unit', AttributeDefinition::UNIT, '' ),
			$d( 'decimals', AttributeDefinition::INT, null, [], 0, 6 ),
			$d( 'separator', AttributeDefinition::ENUM, 'comma', [ 'comma', 'semicolon', 'tab' ] ),
			$d( 'alt', AttributeDefinition::TEXT ),
			$d( 'table', AttributeDefinition::ENUM, $defaultTable, [ 'collapsed', 'open', 'none' ] ),
			$d( 'mode', AttributeDefinition::ENUM, $defaultMode, [ 'auto', 'light', 'dark' ] ),
			// Charts with axes
			$d( 'xlabel', AttributeDefinition::TEXT ),
			$d( 'ylabel', AttributeDefinition::TEXT ),
			$d( 'ymin', AttributeDefinition::NUMBER ),
			$d( 'ymax', AttributeDefinition::NUMBER ),
			$d( 'y2', AttributeDefinition::NAMES, [] ),
			$d( 'y2label', AttributeDefinition::TEXT ),
			$d( 'y2min', AttributeDefinition::NUMBER ),
			$d( 'y2max', AttributeDefinition::NUMBER ),
			$d( 'stacked', AttributeDefinition::STACKED, 'none' ),
			$d( 'horizontal', AttributeDefinition::BOOL, false ),
			$d( 'lines', AttributeDefinition::NAMES, [] ),
			$d( 'smooth', AttributeDefinition::BOOL, false ),
			$d( 'markers', AttributeDefinition::BOOL, true ),
			// Pie and donut
			$d( 'hole', AttributeDefinition::INT, 50, [], 20, 80 ),
			$d( 'percent', AttributeDefinition::BOOL, true ),
			$d( 'slicelabels', AttributeDefinition::YES_NO_AUTO, self::readYesNoAuto( $defaultSliceLabels ) ),
			$d( 'labelsinside', AttributeDefinition::YES_NO_AUTO, self::readYesNoAuto( $defaultLabelsInside ) ),
			$d( 'explode', AttributeDefinition::NAMES, [] ),
			$d( 'explodeoffset', AttributeDefinition::INT, 10, [], 5, 40 ),
			$d( 'start', AttributeDefinition::INT, 0, [], 0, 359 ),
			$d( 'direction', AttributeDefinition::ENUM, 'clockwise', [ 'clockwise', 'counterclockwise' ] ),
			$d( 'shadow', AttributeDefinition::BOOL, false ),
		] );
	}

	public function add( AttributeDefinition $definition ): void {
		$this->definitions[$definition->name] = $definition;
	}

	public function get( string $name ): ?AttributeDefinition {
		return $this->definitions[$name] ?? null;
	}

	/**
	 * @return AttributeDefinition[] by name
	 */
	public function getAll(): array {
		return $this->definitions;
	}

	/**
	 * Copy of this schema with more definitions added.
	 *
	 * @param AttributeDefinition[] $definitions
	 * @return self
	 */
	public function withAdded( array $definitions ): self {
		$copy = clone $this;
		foreach ( $definitions as $definition ) {
			$copy->add( $definition );
		}
		return $copy;
	}

	/**
	 * Turn the text an editor wrote into the attribute's value.
	 *
	 * @param AttributeDefinition $def
	 * @param string $raw
	 * @return mixed
	 * @throws PlotException
	 */
	public function coerce( AttributeDefinition $def, string $raw ): mixed {
		$value = trim( $raw );
		$word = strtolower( $value );
		switch ( $def->kind ) {
			case AttributeDefinition::TEXT:
				return $value;

			case AttributeDefinition::UNIT:
				// "kg" and "µs" are spaced from the number; "%" and "°" are not.
				// A space written as &#32; in the tag form is kept as written.
				if ( $raw !== '' && trim( $raw ) === $raw && preg_match( '/^\p{L}/u', $raw ) ) {
					return ' ' . $raw;
				}
				return $raw;

			case AttributeDefinition::BOOL:
				$bool = self::parseBool( $word );
				if ( $bool === null ) {
					throw new PlotException( 'inpageplots-error-bad-bool', [ $def->name, $value ] );
				}
				return $bool;

			case AttributeDefinition::YES_NO_AUTO:
				if ( $word === '' ) {
					return 'yes';
				}
				if ( !in_array( $word, self::YES_NO_AUTO, true ) ) {
					throw new PlotException( 'inpageplots-error-bad-enum',
						[ $def->name, $value, implode( ', ', self::YES_NO_AUTO ) ] );
				}
				return $word;

			case AttributeDefinition::STACKED:
				if ( $word === 'percent' ) {
					return 'percent';
				}
				$bool = self::parseBool( $word );
				if ( $bool === null ) {
					throw new PlotException( 'inpageplots-error-bad-enum',
						[ $def->name, $value, 'yes, no, percent' ] );
				}
				return $bool ? 'normal' : 'none';

			case AttributeDefinition::ENUM:
				if ( !in_array( $word, $def->values, true ) ) {
					throw new PlotException( 'inpageplots-error-bad-enum',
						[ $def->name, $value, implode( ', ', $def->values ) ] );
				}
				return $word;

			case AttributeDefinition::INT:
				if ( !preg_match( '/^[+-]?\d+$/', $value )
					|| ( $def->min !== null && (int)$value < $def->min )
					|| ( $def->max !== null && (int)$value > $def->max )
				) {
					throw new PlotException( 'inpageplots-error-bad-int',
						[ $def->name, $value, (string)$def->min, (string)$def->max ] );
				}
				return (int)$value;

			case AttributeDefinition::NUMBER:
				$number = self::parseNumber( $value );
				if ( $number === null ) {
					throw new PlotException( 'inpageplots-error-bad-number', [ $def->name, $value ] );
				}
				return $number;

			case AttributeDefinition::NAMES:
				return self::splitList( $value );

			case AttributeDefinition::COLORS:
				$colors = self::splitList( $value );
				foreach ( $colors as $color ) {
					if ( !ColorNames::isValid( $color ) ) {
						throw new PlotException( 'inpageplots-error-bad-color', [ $color ] );
					}
				}
				return array_map( 'strtolower', $colors );
		}
		throw new PlotException( 'inpageplots-error-unknown-attribute', [ $def->name ] );
	}

	/**
	 * A number as written in the data or an attribute, or null if it is not one.
	 *
	 * @param string $text
	 * @return float|null
	 */
	public static function parseNumber( string $text ): ?float {
		if ( !preg_match( self::NUMBER_PATTERN, $text ) ) {
			return null;
		}
		$number = (float)$text;
		return is_finite( $number ) ? $number : null;
	}

	/**
	 * A yes/no/auto setting. Administrators may write true and false, as in
	 * most MediaWiki settings; anything unknown is auto.
	 *
	 * @param mixed $value
	 * @return string
	 */
	private static function readYesNoAuto( mixed $value ): string {
		if ( is_bool( $value ) ) {
			return $value ? 'yes' : 'no';
		}
		$word = is_string( $value ) ? strtolower( trim( $value ) ) : '';
		return in_array( $word, self::YES_NO_AUTO, true ) ? $word : 'auto';
	}

	private static function parseBool( string $word ): ?bool {
		if ( $word === '' || $word === 'yes' ) {
			return true;
		}
		if ( $word === 'no' ) {
			return false;
		}
		return null;
	}

	/**
	 * @param string $value
	 * @return string[]
	 */
	private static function splitList( string $value ): array {
		return array_values( array_filter(
			array_map( 'trim', explode( ',', $value ) ),
			static fn ( $item ) => $item !== ''
		) );
	}
}
