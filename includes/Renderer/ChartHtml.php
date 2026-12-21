<?php

namespace MediaWiki\Extension\InPagePlots\Renderer;

use MediaWiki\Extension\InPagePlots\ChartType\ChartType;
use MediaWiki\Extension\InPagePlots\PlotSpec;
use MediaWiki\Html\Html;
use MediaWiki\Parser\Parser;

/**
 * The parts of a chart's HTML that every renderer shares: the accessible
 * name, the short text description and the data table.
 */
class ChartHtml {

	/** Categories or slices named in the description before it is shortened */
	private const SUMMARY_ITEMS = 10;

	/**
	 * The chart's accessible name: alt if given, else the chart type and title.
	 *
	 * @param PlotSpec $spec
	 * @param ChartType $chartType
	 * @param Parser $parser
	 * @return string Plain text
	 */
	public static function getAccessibleName( PlotSpec $spec, ChartType $chartType, Parser $parser ): string {
		$alt = $spec->getOption( 'alt' );
		if ( $alt !== null && $alt !== '' ) {
			return $alt;
		}
		$typeLabel = $parser->msg( $chartType->getLabelMessageKey() )->text();
		$title = $spec->getOption( 'title' );
		if ( $title === null || $title === '' ) {
			return $typeLabel;
		}
		return $parser->msg( 'inpageplots-name-with-title' )->plaintextParams( $typeLabel, $title )->text();
	}

	/**
	 * A short description of the data for screen readers.
	 *
	 * @param PlotSpec $spec
	 * @param Parser $parser
	 * @return string Plain text
	 */
	public static function getSummary( PlotSpec $spec, Parser $parser ): string {
		$data = $spec->data;
		$list = static function ( array $items ) use ( $parser ): string {
			$shown = array_slice( $items, 0, self::SUMMARY_ITEMS );
			$text = $parser->getTargetLanguage()->commaList( $shown );
			if ( count( $items ) > count( $shown ) ) {
				$text = $parser->msg( 'inpageplots-summary-more' )
					->plaintextParams( $text )->numParams( count( $items ) - count( $shown ) )->text();
			}
			return $text;
		};
		if ( $data['layout'] === 'category' ) {
			$names = array_column( $data['series'], 'name' );
			return $parser->msg( 'inpageplots-summary-category' )
				->numParams( count( $names ) )->plaintextParams( $list( $names ) )
				->numParams( count( $data['categories'] ) )->plaintextParams( $list( $data['categories'] ) )
				->text();
		}
		if ( $data['layout'] === 'labelvalue' ) {
			$labels = array_column( $data['items'], 'label' );
			return $parser->msg( 'inpageplots-summary-labelvalue' )
				->numParams( count( $labels ) )->plaintextParams( $list( $labels ) )->text();
		}
		return '';
	}

	/**
	 * The data as an HTML table, every value escaped.
	 *
	 * @param array $header Header cells
	 * @param array $rows Rows of cells: strings are labels, floats or null are values
	 * @param string|null $caption
	 * @param Parser $parser
	 * @return string HTML
	 */
	public static function getTable( array $header, array $rows, ?string $caption, Parser $parser ): string {
		$lang = $parser->getTargetLanguage();
		$html = '';
		if ( $caption !== null && $caption !== '' ) {
			$html .= Html::element( 'caption', [], $caption );
		}
		$cells = '';
		foreach ( $header as $cell ) {
			$cells .= Html::element( 'th', [ 'scope' => 'col' ], $cell );
		}
		$html .= Html::rawElement( 'thead', [], Html::rawElement( 'tr', [], $cells ) );
		$body = '';
		foreach ( $rows as $row ) {
			$cells = Html::element( 'th', [ 'scope' => 'row' ], (string)array_shift( $row ) );
			foreach ( $row as $value ) {
				$cells .= Html::element( 'td', [],
					$value === null ? '' : $lang->formatNum( self::formatNumber( $value ) ) );
			}
			$body .= Html::rawElement( 'tr', [], $cells );
		}
		$html .= Html::rawElement( 'tbody', [], $body );
		return Html::rawElement( 'table', [ 'class' => 'wikitable ext-inpageplots-table' ], $html );
	}

	/**
	 * A value as plain digits, without exponent or float noise.
	 *
	 * @param float $value
	 * @return string
	 */
	public static function formatNumber( float $value ): string {
		if ( $value == floor( $value ) && abs( $value ) < 1e15 ) {
			return sprintf( '%.0f', $value );
		}
		return rtrim( rtrim( sprintf( '%.10F', $value ), '0' ), '.' );
	}
}
