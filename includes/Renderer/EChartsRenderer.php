<?php

namespace MediaWiki\Extension\InPagePlots\Renderer;

use MediaWiki\Extension\InPagePlots\ChartType\ChartType;
use MediaWiki\Extension\InPagePlots\PlotSpec;
use MediaWiki\Html\Html;
use MediaWiki\Parser\Parser;

/**
 * The v1 renderer: outputs the PlotSpec as JSON for the ext.inPagePlots
 * module, which draws it with Apache ECharts in the browser, followed by
 * the data table.
 */
class EChartsRenderer implements PlotRenderer {

	public const MODULE = 'ext.inPagePlots';
	public const STYLE_MODULE = 'ext.inPagePlots.styles';

	public function render( PlotSpec $spec, ChartType $chartType, Parser $parser, int $index ): string {
		$output = $parser->getOutput();
		$output->addModuleStyles( [ self::STYLE_MODULE ] );
		$output->addModules( array_merge( [ self::MODULE ], $chartType->getClientModules() ) );

		$summaryId = 'ext-inpageplots-summary-' . $index;
		$table = $chartType->getLayout()->toTable( $spec->data );
		$tableMode = $spec->getOption( 'table' ) ?? 'collapsed';

		$chart = Html::element( 'div', [
			'class' => 'ext-inpageplots-chart',
			'role' => 'img',
			'aria-label' => ChartHtml::getAccessibleName( $spec, $chartType, $parser ),
			'aria-describedby' => $summaryId,
			'style' => 'height: ' . (int)$spec->getOption( 'height' ) . 'px;',
			'data-inpageplots' => json_encode( $spec->toArray(), JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION ),
			'data-inpageplots-modules' => json_encode( $chartType->getClientModules() ),
		] );
		$summary = Html::element( 'p', [ 'id' => $summaryId, 'class' => 'ext-inpageplots-summary' ],
			ChartHtml::getSummary( $spec, $parser ) );
		$data = Html::rawElement( 'div', [
				'class' => 'ext-inpageplots-data',
				'data-table' => $tableMode,
			],
			ChartHtml::getTable( $table[0], $table[1], $spec->getOption( 'title' ), $parser )
		);

		return Html::rawElement( 'div', [
				'class' => [ 'ext-inpageplots', 'ext-inpageplots-type-' . $spec->type ],
			],
			$chart . $summary . $data
		);
	}
}
