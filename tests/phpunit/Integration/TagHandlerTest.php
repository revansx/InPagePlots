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

	private function getSpec( string $html ): array {
		$this->assertMatchesRegularExpression( '/data-inpageplots="([^"]*)"/', $html );
		preg_match( '/data-inpageplots="([^"]*)"/', $html, $m );
		return json_decode( html_entity_decode( $m[1], ENT_QUOTES ), true );
	}

	public function testChartOutput(): void {
		$output = $this->parse( self::CHART );
		$html = $output->getRawText();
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
		$html = $this->parse( "{{#tag:inpageplot|Quarter,Team A\nQ1,12\n|type=line|smooth=yes}}" )->getRawText();
		$spec = $this->getSpec( $html );
		$this->assertSame( 'line', $spec['type'] );
		$this->assertTrue( $spec['options']['smooth'] );
	}

	public function testEditorTextIsEscaped(): void {
		$attack = '<script>alert(1)</script> {a} {b@x} javascript:x';
		$html = $this->parse( "{{#tag:inpageplot|Q,\"$attack\"\n\"$attack\",1\n|title=$attack|unit=$attack}}" )
			->getRawText();
		$this->assertStringNotContainsString( '<script>', $html );
		$spec = $this->getSpec( $html );
		$this->assertSame( $attack, $spec['options']['title'] );
		$this->assertSame( $attack, $spec['data']['series'][0]['name'] );
		$this->assertSame( $attack, $spec['data']['categories'][0] );
	}

	public function testErrorOutput(): void {
		$output = $this->parse( "<inpageplot>\nQ,A\nx,1\ny\n</inpageplot>" );
		$html = $output->getRawText();
		$this->assertStringContainsString( 'cdx-message--error', $html );
		$this->assertStringContainsString(
			'Chart error: Line 3: This line has 1 value, but the header row has 2 columns.', $html );
		$this->assertContains( 'Pages_with_broken_plots', $output->getCategoryNames() );
		$this->assertContains( 'Pages_with_plots', $output->getCategoryNames() );
		$this->assertNotContains( 'ext.inPagePlots', $output->getModules() );
	}

	public function testErrorTextIsEscaped(): void {
		$html = $this->parse( '<inpageplot type="<b>x</b>">Q,A' . "\n" . 'x,1</inpageplot>' )->getRawText();
		$this->assertStringNotContainsString( '<b>x', $html );
	}

	public function testMaxPlotsPerPage(): void {
		$this->overrideConfigValue( 'InPagePlotsMaxPlotsPerPage', 2 );
		$this->resetServices();
		$html = $this->parse( str_repeat( self::CHART . "\n", 3 ) )->getRawText();
		$this->assertSame( 2, substr_count( $html, 'data-inpageplots=' ) );
		$this->assertStringContainsString( 'This page has more than 2 charts.', $html );
	}

	public function testUnknownRenderer(): void {
		$this->overrideConfigValue( 'InPagePlotsRenderer', 'r' );
		$this->resetServices();
		$html = $this->parse( self::CHART )->getRawText();
		$this->assertStringContainsString( 'The renderer &quot;r&quot;', $html );
	}

	public function testTableModes(): void {
		$open = $this->parse( "{{#tag:inpageplot|Q,A\nx,1\n|table=open}}" )->getRawText();
		$this->assertStringContainsString( 'data-table="open"', $open );
		$this->overrideConfigValue( 'InPagePlotsDataTable', 'none' );
		$this->resetServices();
		$none = $this->parse( "{{#tag:inpageplot|Q,A\nx,1\n}}" )->getRawText();
		$this->assertStringContainsString( 'data-table="none"', $none );
	}
}
