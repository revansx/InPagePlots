<?php

namespace MediaWiki\Extension\InPagePlots\Layout;

use MediaWiki\Extension\InPagePlots\AttributeSchema;
use MediaWiki\Extension\InPagePlots\PlotException;

/**
 * Header row of series names; then one row per category: a label followed
 * by one value per series. Used by bar, line and area charts.
 */
class CategoryLayout implements DataLayout {

	public function getName(): string {
		return 'category';
	}

	public function read( array $rows ): array {
		if ( !$rows ) {
			throw new PlotException( 'inpageplots-error-no-data' );
		}
		$header = array_shift( $rows );
		$columns = count( $header->fields );
		if ( $columns < 2 ) {
			throw new PlotException( 'inpageplots-error-header-columns', [ 2 ], $header->lineNumber );
		}
		$names = array_slice( $header->fields, 1 );
		self::checkNames( $names, $header->lineNumber );
		if ( !$rows ) {
			throw new PlotException( 'inpageplots-error-no-rows' );
		}

		$categories = [];
		$values = array_fill( 0, count( $names ), [] );
		foreach ( $rows as $row ) {
			if ( count( $row->fields ) !== $columns ) {
				throw new PlotException( 'inpageplots-error-row-length',
					[ count( $row->fields ), $columns ], $row->lineNumber );
			}
			$categories[] = $row->fields[0];
			foreach ( $names as $i => $unused ) {
				$values[$i][] = self::readValue( $row->fields[$i + 1], $row->lineNumber );
			}
		}

		$series = [];
		foreach ( $names as $i => $name ) {
			$series[] = [ 'name' => $name, 'values' => $values[$i] ];
		}
		return [
			'layout' => $this->getName(),
			'header' => $header->fields[0],
			'categories' => $categories,
			'series' => $series,
		];
	}

	public function countSeries( array $data ): int {
		return count( $data['series'] );
	}

	public function countValues( array $data ): int {
		return count( $data['series'] ) * count( $data['categories'] );
	}

	public function toTable( array $data ): array {
		$header = array_merge( [ $data['header'] ], array_column( $data['series'], 'name' ) );
		$rows = [];
		foreach ( $data['categories'] as $i => $category ) {
			$row = [ $category ];
			foreach ( $data['series'] as $series ) {
				$row[] = $series['values'][$i];
			}
			$rows[] = $row;
		}
		return [ $header, $rows ];
	}

	/**
	 * Series names must be present and unique.
	 *
	 * @param string[] $names
	 * @param int $lineNumber
	 * @throws PlotException
	 */
	public static function checkNames( array $names, int $lineNumber ): void {
		$seen = [];
		foreach ( $names as $name ) {
			if ( $name === '' ) {
				throw new PlotException( 'inpageplots-error-empty-header', [], $lineNumber );
			}
			if ( isset( $seen[$name] ) ) {
				throw new PlotException( 'inpageplots-error-duplicate-header', [ $name ], $lineNumber );
			}
			$seen[$name] = true;
		}
	}

	/**
	 * A value cell: a number, or null when empty.
	 *
	 * @param string $field
	 * @param int $lineNumber
	 * @return float|null
	 * @throws PlotException
	 */
	public static function readValue( string $field, int $lineNumber ): ?float {
		if ( $field === '' ) {
			return null;
		}
		$number = AttributeSchema::parseNumber( $field );
		if ( $number === null ) {
			throw new PlotException( 'inpageplots-error-bad-value', [ $field ], $lineNumber );
		}
		return $number;
	}
}
