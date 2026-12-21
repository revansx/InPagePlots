<?php

namespace MediaWiki\Extension\InPagePlots\Tests\Unit;

use MediaWiki\Extension\InPagePlots\CsvReader;
use MediaWiki\Extension\InPagePlots\CsvRow;
use MediaWiki\Extension\InPagePlots\PlotException;
use MediaWikiUnitTestCase;

/**
 * @covers \MediaWiki\Extension\InPagePlots\CsvReader
 */
class CsvReaderTest extends MediaWikiUnitTestCase {

	private function fields( array $rows ): array {
		return array_map( static fn ( CsvRow $row ) => $row->fields, $rows );
	}

	public static function provideRead(): array {
		return [
			'plain' => [ "a,b\nc,d", 'comma', [ [ 'a', 'b' ], [ 'c', 'd' ] ] ],
			'spaces trimmed' => [ " a , b \n c,d ", 'comma', [ [ 'a', 'b' ], [ 'c', 'd' ] ] ],
			'empty lines skipped' => [ "\na,b\n\n  \nc,d\n", 'comma', [ [ 'a', 'b' ], [ 'c', 'd' ] ] ],
			'comments skipped' => [ "# note\na,b\n  # indented\nc,d", 'comma', [ [ 'a', 'b' ], [ 'c', 'd' ] ] ],
			'empty cells' => [ "a,,b,", 'comma', [ [ 'a', '', 'b', '' ] ] ],
			'quoted comma' => [ '"Paris, France",12', 'comma', [ [ 'Paris, France', '12' ] ] ],
			'escaped quote' => [ '"say ""hi""",1', 'comma', [ [ 'say "hi"', '1' ] ] ],
			'quoted hash and at' => [ "\"#1\",5\n\"@x\",6", 'comma', [ [ '#1', '5' ], [ '@x', '6' ] ] ],
			'spaces around quotes' => [ ' "a b" , c', 'comma', [ [ 'a b', 'c' ] ] ],
			'semicolon' => [ "a;b,c\n1;2", 'semicolon', [ [ 'a', 'b,c' ], [ '1', '2' ] ] ],
			'tab' => [ "a\tb c\n1\t2", 'tab', [ [ 'a', 'b c' ], [ '1', '2' ] ] ],
			'SMW markers removed' => [ "[[SMW::off]]\"a\",1\n\"b\",2\n[[SMW::on]]", 'comma',
				[ [ 'a', '1' ], [ 'b', '2' ] ] ],
			'windows line ends' => [ "a,b\r\nc,d\r\n", 'comma', [ [ 'a', 'b' ], [ 'c', 'd' ] ] ],
		];
	}

	/**
	 * @dataProvider provideRead
	 */
	public function testRead( string $input, string $separator, array $expected ): void {
		$this->assertSame( $expected, $this->fields( ( new CsvReader() )->read( $input, $separator ) ) );
	}

	public function testLineNumbers(): void {
		$rows = ( new CsvReader() )->read( "# c\na,b\n\nc,d" );
		$this->assertSame( [ 2, 4 ], array_map( static fn ( $r ) => $r->lineNumber, $rows ) );
	}

	public static function provideErrors(): array {
		return [
			'reserved line' => [ "a,b\n@note", 'inpageplots-error-reserved-line', 2 ],
			'indented reserved line' => [ "a,b\n  @note", 'inpageplots-error-reserved-line', 2 ],
			'unclosed quote' => [ "a,b\n\"x,1", 'inpageplots-error-unclosed-quote', 2 ],
			'text after quote' => [ "\"x\"y,1", 'inpageplots-error-bad-quote', 1 ],
		];
	}

	/**
	 * @dataProvider provideErrors
	 */
	public function testErrors( string $input, string $key, int $line ): void {
		try {
			( new CsvReader() )->read( $input );
			$this->fail( 'Expected an error' );
		} catch ( PlotException $e ) {
			$this->assertSame( $key, $e->getMessageKey() );
			$this->assertSame( $line, $e->getLineNumber() );
		}
	}
}
