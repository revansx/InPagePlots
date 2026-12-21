<?php

namespace MediaWiki\Extension\InPagePlots;

use MediaWiki\Hook\ParserFirstCallInitHook;
use MediaWiki\Parser\Parser;

/**
 * Registers the <inpageplot> tag.
 */
class Hooks implements ParserFirstCallInitHook {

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
}
