<?php

namespace MediaWiki\Extension\InPagePlots;

use MediaWiki\Hook\ParserClearStateHook;
use MediaWiki\Hook\ParserFirstCallInitHook;
use MediaWiki\Parser\Parser;

/**
 * Registers the <inpageplot> tag, and restarts its chart count on each page.
 */
class Hooks implements ParserClearStateHook, ParserFirstCallInitHook {

	private TagHandler $tagHandler;

	public function __construct( TagHandler $tagHandler ) {
		$this->tagHandler = $tagHandler;
	}

	/**
	 * @param Parser $parser
	 */
	public function onParserFirstCallInit( $parser ) {
		$parser->setHook( TagHandler::TAG, [ $this->tagHandler, 'render' ] );
	}

	/**
	 * @param Parser $parser
	 */
	public function onParserClearState( $parser ) {
		$this->tagHandler->resetCount( $parser );
	}
}
