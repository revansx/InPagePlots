<?php

use MediaWiki\Extension\InPagePlots\AttributeSchema;
use MediaWiki\Extension\InPagePlots\ChartType\ChartTypeRegistry;
use MediaWiki\Extension\InPagePlots\PlotParser;
use MediaWiki\Extension\InPagePlots\Renderer\RendererFactory;
use MediaWiki\Extension\InPagePlots\TagHandler;
use MediaWiki\MediaWikiServices;
use MediaWiki\Registration\ExtensionRegistry;

return [
	'InPagePlots.ChartTypeRegistry' => static function ( MediaWikiServices $services ): ChartTypeRegistry {
		return new ChartTypeRegistry(
			ExtensionRegistry::getInstance()->getAttribute( 'InPagePlotsChartTypes' ),
			$services->getObjectFactory()
		);
	},

	'InPagePlots.RendererFactory' => static function ( MediaWikiServices $services ): RendererFactory {
		return new RendererFactory(
			ExtensionRegistry::getInstance()->getAttribute( 'InPagePlotsRenderers' ),
			$services->getObjectFactory(),
			$services->getMainConfig()->get( 'InPagePlotsRenderer' )
		);
	},

	'InPagePlots.PlotParser' => static function ( MediaWikiServices $services ): PlotParser {
		$config = $services->getMainConfig();
		return new PlotParser(
			$services->get( 'InPagePlots.ChartTypeRegistry' ),
			AttributeSchema::newCore(
				$config->get( 'InPagePlotsDefaultHeight' ),
				$config->get( 'InPagePlotsDataTable' ),
				$config->get( 'InPagePlotsDefaultMode' ),
				$config->get( 'InPagePlotsDefaultSliceLabels' ),
				$config->get( 'InPagePlotsDefaultLabelsInside' )
			),
			[
				'maxDataPoints' => $config->get( 'InPagePlotsMaxDataPoints' ),
				'maxSeries' => $config->get( 'InPagePlotsMaxSeries' ),
				'maxInputSize' => $config->get( 'InPagePlotsMaxInputSize' ),
			],
			$config->get( 'InPagePlotsPalette' )
		);
	},

	'InPagePlots.TagHandler' => static function ( MediaWikiServices $services ): TagHandler {
		return new TagHandler(
			$services->get( 'InPagePlots.PlotParser' ),
			$services->get( 'InPagePlots.ChartTypeRegistry' ),
			$services->get( 'InPagePlots.RendererFactory' ),
			$services->getMainConfig()->get( 'InPagePlotsMaxPlotsPerPage' )
		);
	},
];
