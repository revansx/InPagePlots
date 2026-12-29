<?php

namespace MediaWiki\Extension\InPagePlots;

use LogicException;
use MediaWiki\Extension\InPagePlots\ChartType\ChartTypeRegistry;
use MediaWiki\Extension\InPagePlots\Renderer\RendererFactory;
use MediaWiki\Html\Html;
use MediaWiki\Message\Message;
use MediaWiki\Parser\Parser;
use MediaWiki\Parser\PPFrame;
use WeakMap;

/**
 * Handles the <inpageplot> tag: counts it against the per-page limit, reads
 * it into a PlotSpec, and hands it to the configured renderer. A chart that
 * cannot be drawn is replaced by an error box.
 */
class TagHandler {

	public const TAG = 'inpageplot';
	public const TRACKING_CATEGORY = 'inpageplots-tracking-category';
	public const ERROR_CATEGORY = 'inpageplots-error-category';

	private PlotParser $plotParser;
	private ChartTypeRegistry $chartTypes;
	private RendererFactory $rendererFactory;
	private int $maxPlotsPerPage;
	/** @var WeakMap<Parser,int> Charts seen so far on the page each parser is working on */
	private WeakMap $counts;

	public function __construct(
		PlotParser $plotParser,
		ChartTypeRegistry $chartTypes,
		RendererFactory $rendererFactory,
		int $maxPlotsPerPage
	) {
		$this->plotParser = $plotParser;
		$this->chartTypes = $chartTypes;
		$this->rendererFactory = $rendererFactory;
		$this->maxPlotsPerPage = $maxPlotsPerPage;
		$this->counts = new WeakMap();
	}

	/**
	 * Start counting from the beginning, because the parser starts a new page.
	 *
	 * The count is not kept in the ParserOutput: Parsoid gives every
	 * extension tag a new one, so each chart would be the first on its page.
	 *
	 * @param Parser $parser
	 */
	public function resetCount( Parser $parser ): void {
		unset( $this->counts[$parser] );
	}

	/**
	 * Parser tag hook.
	 *
	 * @param string|null $input
	 * @param array $args
	 * @param Parser $parser
	 * @param PPFrame $frame
	 * @return string HTML
	 */
	public function render( ?string $input, array $args, Parser $parser, PPFrame $frame ): string {
		$index = ( $this->counts[$parser] ?? 0 ) + 1;
		$this->counts[$parser] = $index;
		$parser->addTrackingCategory( self::TRACKING_CATEGORY );

		try {
			if ( $index > $this->maxPlotsPerPage ) {
				throw new PlotException( 'inpageplots-error-too-many-plots', [ $this->maxPlotsPerPage ] );
			}
			$spec = $this->plotParser->parse( self::stripLeadingNewline( $input ?? '' ), $args );
			$chartType = $this->chartTypes->get( $spec->type );
			if ( !$chartType ) {
				// PlotParser has already refused unknown types.
				throw new LogicException( "Chart type {$spec->type} disappeared after parsing" );
			}
			return $this->rendererFactory->getRenderer()->render( $spec, $chartType, $parser, $index );
		} catch ( PlotException $e ) {
			$parser->addTrackingCategory( self::ERROR_CATEGORY );
			return $this->renderError( $e, $parser );
		}
	}

	/**
	 * The body starts on the line after the opening tag; that newline is not
	 * part of the data, so line 1 is the first line of data.
	 *
	 * @param string $input
	 * @return string
	 */
	public static function stripLeadingNewline( string $input ): string {
		return preg_replace( '/^\r?\n/', '', $input );
	}

	private function renderError( PlotException $e, Parser $parser ): string {
		// Numbers as number parameters, so {{PLURAL}} and digit formatting
		// apply; everything else as plain text, never parsed
		$params = array_map(
			static fn ( $param ) => is_int( $param )
				? Message::numParam( $param )
				: Message::plaintextParam( (string)$param ),
			$e->getParams()
		);
		$message = $parser->msg( $e->getMessageKey() )->params( ...$params )->text();
		if ( $e->getLineNumber() !== null ) {
			$message = $parser->msg( 'inpageplots-error-at-line' )
				->numParams( $e->getLineNumber() )->plaintextParams( $message )->text();
		}
		$html = $parser->msg( 'inpageplots-error' )->plaintextParams( $message )->escaped();
		$parser->getOutput()->addModuleStyles( [ 'mediawiki.codex.messagebox.styles' ] );
		return Html::errorBox( $html, '', 'ext-inpageplots-error' );
	}
}
