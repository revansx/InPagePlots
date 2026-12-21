<?php

namespace MediaWiki\Extension\InPagePlots;

/**
 * Reads the body of a tag into rows of fields. Knows about quoting,
 * separators, comment lines and reserved lines, but nothing about what the
 * fields mean: that is the job of a data layout.
 */
class CsvReader {

	private const SEPARATORS = [
		'comma' => ',',
		'semicolon' => ';',
		'tab' => "\t",
	];

	/**
	 * @param string $input The tag body, with any newline right after the
	 *  opening tag already removed
	 * @param string $separator comma, semicolon or tab
	 * @return CsvRow[] Non-empty, non-comment lines in order
	 * @throws PlotException
	 */
	public function read( string $input, string $separator = 'comma' ): array {
		$sep = self::SEPARATORS[$separator] ?? ',';
		// Semantic MediaWiki wraps some query results in these markers and
		// removes them later in parsing, after the tag has seen its body
		$input = preg_replace( '/\[\[SMW::(?:off|on)\]\]/i', '', $input );
		$lines = preg_split( '/\r\n|\r|\n/', $input );
		$rows = [];
		foreach ( $lines as $index => $line ) {
			$lineNumber = $index + 1;
			$trimmed = ltrim( $line );
			if ( trim( $line ) === '' || str_starts_with( $trimmed, '#' ) ) {
				continue;
			}
			if ( str_starts_with( $trimmed, '@' ) ) {
				throw new PlotException( 'inpageplots-error-reserved-line', [], $lineNumber );
			}
			try {
				$rows[] = new CsvRow( $lineNumber, $this->splitLine( $line, $sep ) );
			} catch ( PlotException $e ) {
				throw $e->atLine( $lineNumber );
			}
		}
		return $rows;
	}

	/**
	 * Split one line into fields, following RFC 4180 within the line.
	 * Spaces around fields and around quoted fields are ignored.
	 *
	 * @param string $line
	 * @param string $sep
	 * @return string[]
	 * @throws PlotException
	 */
	private function splitLine( string $line, string $sep ): array {
		$fields = [];
		$length = strlen( $line );
		$pos = 0;
		while ( true ) {
			// Skip spaces before the field (but never the separator itself)
			while ( $pos < $length && $line[$pos] !== $sep && ( $line[$pos] === ' ' || $line[$pos] === "\t" ) ) {
				$pos++;
			}
			if ( $pos < $length && $line[$pos] === '"' ) {
				$pos++;
				$value = '';
				while ( true ) {
					$quote = strpos( $line, '"', $pos );
					if ( $quote === false ) {
						throw new PlotException( 'inpageplots-error-unclosed-quote' );
					}
					$value .= substr( $line, $pos, $quote - $pos );
					$pos = $quote + 1;
					if ( $pos < $length && $line[$pos] === '"' ) {
						$value .= '"';
						$pos++;
						continue;
					}
					break;
				}
				while ( $pos < $length && $line[$pos] !== $sep && ( $line[$pos] === ' ' || $line[$pos] === "\t" ) ) {
					$pos++;
				}
				if ( $pos < $length && $line[$pos] !== $sep ) {
					throw new PlotException( 'inpageplots-error-bad-quote' );
				}
				$fields[] = $value;
			} else {
				$next = strpos( $line, $sep, $pos );
				$end = $next === false ? $length : $next;
				$fields[] = trim( substr( $line, $pos, $end - $pos ) );
				$pos = $end;
			}
			if ( $pos >= $length ) {
				break;
			}
			// Step over the separator
			$pos++;
			if ( $pos === $length ) {
				// Line ends with a separator: one more, empty field
				$fields[] = '';
				break;
			}
		}
		return $fields;
	}
}
