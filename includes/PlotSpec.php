<?php

namespace MediaWiki\Extension\InPagePlots;

/**
 * A validated chart, independent of how it is drawn: type, options and data.
 * Every text value in it is plain text, never HTML.
 *
 * The version goes up whenever the meaning or shape of an existing field
 * changes; adding an optional field does not change it. Browser code must
 * draw every version it knows, because the parser cache keeps old output.
 */
final class PlotSpec {

	public const VERSION = 1;

	/**
	 * @param string $type Chart type name
	 * @param array $options Every attribute the chart type accepts, with defaults applied
	 * @param array $data As read by the chart type's layout
	 */
	public function __construct(
		public readonly string $type,
		public readonly array $options,
		public readonly array $data
	) {
	}

	public function getOption( string $name ): mixed {
		return $this->options[$name] ?? null;
	}

	/**
	 * JSON-safe form, as passed to the browser.
	 */
	public function toArray(): array {
		return [
			'version' => self::VERSION,
			'type' => $this->type,
			'options' => $this->options,
			'data' => $this->data,
		];
	}
}
