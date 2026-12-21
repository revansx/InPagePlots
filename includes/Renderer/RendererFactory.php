<?php

namespace MediaWiki\Extension\InPagePlots\Renderer;

use MediaWiki\Extension\InPagePlots\PlotException;
use Wikimedia\ObjectFactory\ObjectFactory;

/**
 * Creates the renderer named by $wgInPagePlotsRenderer.
 */
class RendererFactory {

	private array $specs;
	private ObjectFactory $objectFactory;
	private string $name;
	private ?PlotRenderer $renderer = null;

	/**
	 * @param array $specs name => ObjectFactory spec, from InPagePlotsRenderers
	 * @param ObjectFactory $objectFactory
	 * @param string $name Configured renderer name
	 */
	public function __construct( array $specs, ObjectFactory $objectFactory, string $name ) {
		$this->specs = $specs;
		$this->objectFactory = $objectFactory;
		$this->name = $name;
	}

	/**
	 * @return PlotRenderer
	 * @throws PlotException If the configured renderer does not exist
	 */
	public function getRenderer(): PlotRenderer {
		if ( !$this->renderer ) {
			if ( !isset( $this->specs[$this->name] ) ) {
				throw new PlotException( 'inpageplots-error-renderer', [ $this->name ] );
			}
			$this->renderer = $this->objectFactory->createObject(
				$this->specs[$this->name], [ 'assertClass' => PlotRenderer::class ] );
		}
		return $this->renderer;
	}
}
