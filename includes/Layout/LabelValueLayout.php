<?php

namespace MediaWiki\Extension\InPagePlots\Layout;

use MediaWiki\Extension\InPagePlots\PlotException;

/**
 * Header row of two names; then one row per item: a label and a value.
 * Used by pie and donut charts. Labels must be unique and values must not
 * be negative.
 */
class LabelValueLayout implements DataLayout {

	public function getName(): string {
		return 'labelvalue';
	}

	public function read( array $rows ): array {
		if ( !$rows ) {
			throw new PlotException( 'inpageplots-error-no-data' );
		}
		$header = array_shift( $rows );
		if ( count( $header->fields ) !== 2 ) {
			throw new PlotException( 'inpageplots-error-labelvalue-columns',
				[ count( $header->fields ) ], $header->lineNumber );
		}
		CategoryLayout::checkNames( $header->fields, $header->lineNumber );
		if ( !$rows ) {
			throw new PlotException( 'inpageplots-error-no-rows' );
		}

		$items = [];
		$seen = [];
		foreach ( $rows as $row ) {
			if ( count( $row->fields ) !== 2 ) {
				throw new PlotException( 'inpageplots-error-row-length',
					[ count( $row->fields ), 2 ], $row->lineNumber );
			}
			[ $label, $field ] = $row->fields;
			if ( isset( $seen[$label] ) ) {
				throw new PlotException( 'inpageplots-error-duplicate-label', [ $label ], $row->lineNumber );
			}
			$seen[$label] = true;
			$value = CategoryLayout::readValue( $field, $row->lineNumber );
			if ( $value !== null && $value < 0 ) {
				throw new PlotException( 'inpageplots-error-negative', [ $field ], $row->lineNumber );
			}
			$items[] = [ 'label' => $label, 'value' => $value ];
		}
		return [
			'layout' => $this->getName(),
			'labelHeader' => $header->fields[0],
			'valueHeader' => $header->fields[1],
			'items' => $items,
		];
	}

	public function countSeries( array $data ): int {
		return count( $data['items'] );
	}

	public function countValues( array $data ): int {
		return count( $data['items'] );
	}

	public function toTable( array $data ): array {
		$rows = [];
		foreach ( $data['items'] as $item ) {
			$rows[] = [ $item['label'], $item['value'] ];
		}
		return [ [ $data['labelHeader'], $data['valueHeader'] ], $rows ];
	}
}
