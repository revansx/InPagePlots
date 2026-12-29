<?php

namespace MediaWiki\Extension\InPagePlots\Tests\Integration;

use MediaWiki\Parser\ParserOptions;
use MediaWiki\Parser\ParserOutput;
use MediaWiki\Title\Title;
use MediaWikiIntegrationTestCase;

/**
 * @covers \MediaWiki\Extension\InPagePlots\TagHandler
 * @covers \MediaWiki\Extension\InPagePlots\Hooks
 * @covers \MediaWiki\Extension\InPagePlots\Renderer\EChartsRenderer
 * @covers \MediaWiki\Extension\InPagePlots\Renderer\ChartHtml
 * @covers \MediaWiki\Extension\InPagePlots\Renderer\RendererFactory
 * @group Database
 */
class TagHandlerTest extends MediaWikiIntegrationTestCase {

	private const CHART = "<inpageplot type=\"bar\" title=\"Tickets\">\nQuarter,Team A\nQ1,12\nQ2,15\n</inpageplot>";

	protected function setUp(): void {
		parent::setUp();
		$this->overrideConfigValue( 'LanguageCode', 'en' );
	}

	private function parse( string $text ): ParserOutput {
		$parser = $this->getServiceContainer()->getParserFactory()->create();
		return $parser->parse( $text, Title::makeTitle( NS_MAIN, 'InPagePlotsTest' ), ParserOptions::newFromAnon() );
	}

	/**
	 * Parse a page the way Parsoid does it, the default from MediaWiki 1.47.
	 */
	private function parseWithParsoid( string $text, string $title = 'InPagePlotsTest' ): ParserOutput {
		$options = ParserOptions::newFromAnon();
		$options->setUseParsoid();
		return $this->getServiceContainer()->getParsoidParserFactory()->create()
			->parse( $text, Title::makeTitle( NS_MAIN, $title ), $options );
	}

	public static function provideParsers(): array {
		return [ 'legacy parser' => [ 'parse' ], 'Parsoid' => [ 'parseWithParsoid' ] ];
	}

	private function getSummaryIds( string $html, string $attribute ): array {
		preg_match_all( '/ ' . $attribute . '="(ext-inpageplots-summary-\d+)"/', $html, $m );
		return $m[1];
	}

	private function getSpec( string $html ): array {
		$this->assertMatchesRegularExpression( '/data-inpageplots="([^"]*)"/', $html );
		preg_match( '/data-inpageplots="([^"]*)"/', $html, $m );
		return json_decode( html_entity_decode( $m[1], ENT_QUOTES ), true );
	}

	public function testChartOutput(): void {
		$output = $this->parse( self::CHART );
		$html = $output->getContentHolderText();
		$this->assertStringContainsString( 'class="ext-inpageplots ext-inpageplots-type-bar"', $html );
		$this->assertStringContainsString( 'role="img"', $html );
		$this->assertStringContainsString( 'aria-label="Bar chart: Tickets"', $html );
		$this->assertStringContainsString( 'style="height: 400px;"', $html );
		$this->assertStringContainsString( '<caption>Tickets</caption>', $html );
		$this->assertStringContainsString( '<th scope="row">Q2</th><td>15</td>', $html );
		$this->assertStringContainsString( 'One series: Team A. 2 categories: Q1, Q2.', $html );
		$spec = $this->getSpec( $html );
		$this->assertSame( 1, $spec['version'] );
		$this->assertSame( [ 12.0, 15.0 ], $spec['data']['series'][0]['values'] );
		$this->assertContains( 'ext.inPagePlots', $output->getModules() );
		$this->assertContains( 'ext.inPagePlots.styles', $output->getModuleStyles() );
		$this->assertContains( 'Pages_with_plots', $output->getCategoryNames() );
		$this->assertNotContains( 'Pages_with_broken_plots', $output->getCategoryNames() );
	}

	public function testTemplateForm(): void {
		$html = $this->parse( "{{#tag:inpageplot|Quarter,Team A\nQ1,12\n|type=line|smooth=yes}}" )
			->getContentHolderText();
		$spec = $this->getSpec( $html );
		$this->assertSame( 'line', $spec['type'] );
		$this->assertTrue( $spec['options']['smooth'] );
	}

	public function testEditorTextIsEscaped(): void {
		$attack = '<script>alert(1)</script> {a} {b@x} javascript:x';
		$html = $this->parse( "{{#tag:inpageplot|Q,\"$attack\"\n\"$attack\",1\n|title=$attack|unit=$attack}}" )
			->getContentHolderText();
		$this->assertStringNotContainsString( '<script>', $html );
		$spec = $this->getSpec( $html );
		$this->assertSame( $attack, $spec['options']['title'] );
		$this->assertSame( $attack, $spec['data']['series'][0]['name'] );
		$this->assertSame( $attack, $spec['data']['categories'][0] );
	}

	public function testErrorOutput(): void {
		$output = $this->parse( "<inpageplot>\nQ,A\nx,1\ny\n</inpageplot>" );
		$html = $output->getContentHolderText();
		$this->assertStringContainsString( 'cdx-message--error', $html );
		$this->assertStringContainsString(
			'Chart error: Line 3: This line has 1 value, but the header row has 2 columns.', $html );
		$this->assertContains( 'Pages_with_broken_plots', $output->getCategoryNames() );
		$this->assertContains( 'Pages_with_plots', $output->getCategoryNames() );
		$this->assertNotContains( 'ext.inPagePlots', $output->getModules() );
	}

	public function testErrorTextIsEscaped(): void {
		$html = $this->parse( '<inpageplot type="<b>x</b>">Q,A' . "\n" . 'x,1</inpageplot>' )->getContentHolderText();
		$this->assertStringNotContainsString( '<b>x', $html );
	}

	/**
	 * @dataProvider provideParsers
	 */
	public function testMaxPlotsPerPage( string $parse ): void {
		$this->overrideConfigValue( 'InPagePlotsMaxPlotsPerPage', 2 );
		$this->resetServices();
		$output = $this->$parse( str_repeat( self::CHART . "\n\n", 3 ) );
		$html = $output->getContentHolderText();
		$this->assertSame( 2, substr_count( $html, 'data-inpageplots=' ) );
		$this->assertStringContainsString( 'This page has more than 2 charts.', $html );
		$this->assertContains( 'Pages_with_broken_plots', $output->getCategoryNames() );
	}

	/**
	 * @dataProvider provideParsers
	 */
	public function testEachChartHasItsOwnDescription( string $parse ): void {
		$template = "{{#tag:inpageplot|Q,A\nx,1\n|type=line}}";
		$html = $this->$parse( self::CHART . "\n\n$template\n\n" . self::CHART )->getContentHolderText();
		$ids = [ 'ext-inpageplots-summary-1', 'ext-inpageplots-summary-2', 'ext-inpageplots-summary-3' ];
		$this->assertSame( $ids, $this->getSummaryIds( $html, 'id' ) );
		$this->assertSame( $ids, $this->getSummaryIds( $html, 'aria-describedby' ) );
	}

	/**
	 * One parser does many pages in jobs and scripts: each page counts from 1.
	 */
	public function testCountRestartsOnEachPage(): void {
		$parser = $this->getServiceContainer()->getParserFactory()->create();
		foreach ( [ 'InPagePlotsTest', 'InPagePlotsTest2' ] as $name ) {
			$output = $parser->parse( self::CHART . "\n\n" . self::CHART,
				Title::makeTitle( NS_MAIN, $name ), ParserOptions::newFromAnon() );
			$this->assertSame( [ 'ext-inpageplots-summary-1', 'ext-inpageplots-summary-2' ],
				$this->getSummaryIds( $output->getContentHolderText(), 'id' ) );
			$html = $this->parseWithParsoid( self::CHART, $name )->getContentHolderText();
			$this->assertSame( [ 'ext-inpageplots-summary-1' ], $this->getSummaryIds( $html, 'id' ) );
		}
	}

	public static function provideErrors(): iterable {
		$errors = [
			'unknown attribute' => [
				"<inpageplot colour=\"red\">\nQ,A\nx,1\n</inpageplot>",
				'Chart error: "colour" is not an attribute of bar charts.'
			],
			'data error with line number' => [
				"<inpageplot>\nQ,A\n# a comment\nx,lots\n</inpageplot>",
				'Chart error: Line 3: "lots" is not a number. Write numbers with a full stop as the ' .
					'decimal mark and without thousands separators.'
			],
			'reserved line' => [
				"<inpageplot type=\"pie\">\nLabel,Value\n@annotate x\na,1\n</inpageplot>",
				'Chart error: Line 2: Lines starting with @ are reserved. Put a label that starts ' .
					'with @ in double quotes.'
			],
			'error text is escaped' => [
				"{{#tag:inpageplot|Label,Value\na,1\n|type=pie|explode=<i>x</i>}}",
				'Chart error: explode names "<i>x</i>", which is not a label in the data.'
			],
			'unknown slice from template' => [
				"{{#tag:inpageplot|Label,Value\na,1\n|type=donut|explode=b}}",
				'Chart error: explode names "b", which is not a label in the data.'
			],
		];
		foreach ( self::provideParsers() as $parserName => [ $parse ] ) {
			foreach ( $errors as $name => [ $wikitext, $message ] ) {
				yield "$name, $parserName" => [ $parse, $wikitext, $message ];
			}
		}
	}

	/**
	 * The box itself is core's, and its markup differs between MediaWiki
	 * versions; the text in it must be exactly the message, with no markup.
	 *
	 * @dataProvider provideErrors
	 */
	public function testErrorBox( string $parse, string $wikitext, string $message ): void {
		$html = $this->$parse( $wikitext )->getContentHolderText();
		$this->assertStringNotContainsString( 'data-inpageplots=', $html );
		$this->assertMatchesRegularExpression( '/<div class="[^"]*\bcdx-message--error\b[^"]*"/', $html );
		$this->assertMatchesRegularExpression( '/<div class="[^"]*\bext-inpageplots-error\b[^"]*"/', $html );
		$this->assertSame( 1,
			preg_match_all( '!<div class="cdx-message__content">([^<]*)</div>!', $html, $m ) );
		$this->assertSame( $message, html_entity_decode( $m[1][0], ENT_QUOTES ) );
	}

	public function testUnknownRenderer(): void {
		$this->overrideConfigValue( 'InPagePlotsRenderer', 'r' );
		$this->resetServices();
		$html = $this->parse( self::CHART )->getContentHolderText();
		$this->assertStringContainsString( 'The renderer &quot;r&quot;', $html );
	}

	public function testTableModes(): void {
		$open = $this->parse( "{{#tag:inpageplot|Q,A\nx,1\n|table=open}}" )->getContentHolderText();
		$this->assertStringContainsString( 'data-table="open"', $open );
		$this->overrideConfigValue( 'InPagePlotsDataTable', 'none' );
		$this->resetServices();
		$none = $this->parse( "{{#tag:inpageplot|Q,A\nx,1\n}}" )->getContentHolderText();
		$this->assertStringContainsString( 'data-table="none"', $none );
	}
}
