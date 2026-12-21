<?php

namespace MediaWiki\Extension\InPagePlots;

/**
 * One line of the tag body, split into fields.
 */
final class CsvRow {

	/**
	 * @param int $lineNumber Line in the tag body, counted from 1
	 * @param string[] $fields
	 */
	public function __construct(
		public readonly int $lineNumber,
		public readonly array $fields
	) {
	}
}
