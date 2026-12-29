<?php

namespace MediaWiki\Extension\InPagePlots\Tests\Unit;

use MediaWiki\Extension\InPagePlots\AttributeDefinition;
use MediaWiki\Extension\InPagePlots\AttributeSchema;
use MediaWiki\Extension\InPagePlots\ChartType\AbstractChartType;
use MediaWiki\Extension\InPagePlots\ChartType\AreaChart;
use MediaWiki\Extension\InPagePlots\ChartType\BarChart;
use MediaWiki\Extension\InPagePlots\ChartType\ChartTypeRegistry;
use MediaWiki\Extension\InPagePlots\ChartType\DonutChart;
use MediaWiki\Extension\InPagePlots\ChartType\LineChart;
use MediaWiki\Extension\InPagePlots\ChartType\PieChart;
use MediaWiki\Extension\InPagePlots\Layout\DataLayout;
use MediaWiki\Extension\InPagePlots\Layout\LabelValueLayout;
use MediaWiki\Extension\InPagePlots\PlotException;
use MediaWiki\Extension\InPagePlots\PlotParser;
use MediaWiki\Extension\InPagePlots\PlotSpec;
use MediaWikiUnitTestCase;
use Psr\Container\ContainerInterface;
use Wikimedia\ObjectFactory\ObjectFactory;

/**
 * @covers \MediaWiki\Extension\InPagePlots\PlotParser
 * @covers \MediaWiki\Extension\InPagePlots\PlotSpec
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\ChartTypeRegistry
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\AbstractChartType
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\CartesianChartType
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\BarChart
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\LineChart
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\AreaChart
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\PieChart
 * @covers \MediaWiki\Extension\InPagePlots\ChartType\DonutChart
 * @covers \MediaWiki\Extension\InPagePlots\Layout\CategoryLayout
 * @covers \MediaWiki\Extension\InPagePlots\Layout\LabelValueLayout
 */
class PlotParserTest extends MediaWikiUnitTestCase {

	private const PALETTE = [ '#111111', '#222222' ];

	private const BARS = "Quarter,Team A,Team B\nQ1,12,9\nQ2,15,\nQ3,9,14";
	private const SLICES = "Severity,Issues\nCritical,3\nHigh,11\nLow,40";

	public static function newRegistry( array $extra = [] ): ChartTypeRegistry {
		return new ChartTypeRegistry( $extra + [
			'bar' => new BarChart(),
			'line' => new LineChart(),
			'area' => new AreaChart(),
			'pie' => new PieChart(),
			'donut' => new DonutChart(),
		], new ObjectFactory( new class implements ContainerInterface {
			public function get( string $id ) {
				return null;
			}

			public function has( string $id ): bool {
				return false;
			}
		} ) );
	}

	private function newParser( array $limits = [], array $extraTypes = [] ): PlotParser {
		return new PlotParser(
			self::newRegistry( $extraTypes ),
			AttributeSchema::newCore( 400, 'collapsed' ),
			$limits + [ 'maxDataPoints' => 5000, 'maxSeries' => 20, 'maxInputSize' => 100000 ],
			self::PALETTE
		);
	}

	private function assertPlotError( string $key, string $input, array $args, array $limits = [] ): PlotException {
		try {
			$this->newParser( $limits )->parse( $input, $args );
		} catch ( PlotException $e ) {
			$this->assertSame( $key, $e->getMessageKey() );
			return $e;
		}
		$this->fail( "Expected $key" );
	}

	public function testBarDefaults(): void {
		$spec = $this->newParser()->parse( self::BARS, [] );
		$this->assertSame( 'bar', $spec->type );
		$this->assertSame( 400, $spec->getOption( 'height' ) );
		$this->assertSame( 'bottom', $spec->getOption( 'legend' ) );
		$this->assertSame( 'none', $spec->getOption( 'stacked' ) );
		$this->assertSame( self::PALETTE, $spec->getOption( 'colors' ) );
		$this->assertSame( 'collapsed', $spec->getOption( 'table' ) );
		$this->assertSame( 'auto', $spec->getOption( 'mode' ) );
		$this->assertArrayNotHasKey( 'smooth', $spec->options );
		$this->assertArrayNotHasKey( 'hole', $spec->options );
		$this->assertSame( [
			'layout' => 'category',
			'header' => 'Quarter',
			'categories' => [ 'Q1', 'Q2', 'Q3' ],
			'series' => [
				[ 'name' => 'Team A', 'values' => [ 12.0, 15.0, 9.0 ] ],
				[ 'name' => 'Team B', 'values' => [ 9.0, null, 14.0 ] ],
			],
		], $spec->data );
	}

	public function testMode(): void {
		foreach ( [ 'bar', 'line', 'area', 'pie', 'donut' ] as $type ) {
			$input = $type === 'pie' || $type === 'donut' ? "L,V\na,1" : self::BARS;
			$spec = $this->newParser()->parse( $input, [ 'type' => $type, 'mode' => 'Dark' ] );
			$this->assertSame( 'dark', $spec->getOption( 'mode' ), $type );
		}
		$this->assertPlotError( 'inpageplots-error-bad-enum', self::BARS, [ 'mode' => 'black' ] );
	}

	public function testVersion(): void {
		$array = $this->newParser()->parse( self::BARS, [] )->toArray();
		$this->assertSame( 1, $array['version'] );
		$this->assertSame( PlotSpec::VERSION, $array['version'] );
		$this->assertSame( [ 'version', 'type', 'options', 'data' ], array_keys( $array ) );
	}

	public function testTypeDefaults(): void {
		$parser = $this->newParser();
		$this->assertTrue( $parser->parse( self::BARS, [ 'type' => 'line' ] )->getOption( 'markers' ) );
		$this->assertFalse( $parser->parse( self::BARS, [ 'type' => 'area' ] )->getOption( 'markers' ) );
		$pie = $parser->parse( self::SLICES, [ 'type' => 'pie' ] );
		$this->assertSame( 'right', $pie->getOption( 'legend' ) );
		$this->assertTrue( $pie->getOption( 'percent' ) );
		$this->assertSame( 0, $pie->getOption( 'start' ) );
		$this->assertSame( 'clockwise', $pie->getOption( 'direction' ) );
		$this->assertFalse( $pie->getOption( 'shadow' ) );
		$this->assertSame( 10, $pie->getOption( 'explodeoffset' ) );
		$this->assertArrayNotHasKey( 'hole', $pie->options );
		$this->assertSame( 50, $parser->parse( self::SLICES, [ 'type' => 'donut' ] )->getOption( 'hole' ) );
	}

	public function testAttributesCaseInsensitive(): void {
		$spec = $this->newParser()->parse( self::BARS, [ 'TYPE' => 'Bar', 'Stacked' => 'Percent' ] );
		$this->assertSame( 'percent', $spec->getOption( 'stacked' ) );
	}

	public function testPieOptions(): void {
		$spec = $this->newParser()->parse( self::SLICES, [
			'type' => 'donut', 'explode' => 'Critical, High', 'explodeoffset' => '20',
			'start' => '90', 'direction' => 'counterclockwise', 'shadow' => '', 'hole' => '30',
		] );
		$this->assertSame( [ 'Critical', 'High' ], $spec->getOption( 'explode' ) );
		$this->assertSame( 20, $spec->getOption( 'explodeoffset' ) );
		$this->assertSame( 90, $spec->getOption( 'start' ) );
		$this->assertSame( 'counterclockwise', $spec->getOption( 'direction' ) );
		$this->assertTrue( $spec->getOption( 'shadow' ) );
		$this->assertSame( 30, $spec->getOption( 'hole' ) );
		$this->assertSame( [ 'label' => 'Low', 'value' => 40.0 ], $spec->data['items'][2] );
	}

	public function testSliceLabels(): void {
		foreach ( [ 'pie', 'donut' ] as $type ) {
			$default = $this->newParser()->parse( self::SLICES, [ 'type' => $type ] );
			$this->assertSame( 'auto', $default->getOption( 'slicelabels' ) );
			$this->assertSame( 'auto', $default->getOption( 'labelsinside' ) );
			$spec = $this->newParser()->parse( self::SLICES,
				[ 'type' => $type, 'slicelabels' => 'Yes', 'labelsinside' => 'no' ] );
			$this->assertSame( 'yes', $spec->getOption( 'slicelabels' ) );
			$this->assertSame( 'no', $spec->getOption( 'labelsinside' ) );
		}
		$this->assertPlotError( 'inpageplots-error-unknown-attribute', self::BARS, [ 'slicelabels' => 'yes' ] );
	}

	public function testHorizontalWithLinesAndSecondAxis(): void {
		$spec = $this->newParser()->parse( self::BARS, [ 'horizontal' => '', 'lines' => 'Team B', 'y2' => 'Team B' ] );
		$this->assertTrue( $spec->getOption( 'horizontal' ) );
		$this->assertSame( [ 'Team B' ], $spec->getOption( 'y2' ) );
	}

	public function testSeparator(): void {
		$spec = $this->newParser()->parse( "Q;A\nx;1.5", [ 'separator' => 'semicolon', 'type' => 'line' ] );
		$this->assertSame( 'x', $spec->data['categories'][0] );
		$this->assertPlotError( 'inpageplots-error-bad-value', "Q;A\nx;1,5", [ 'separator' => 'semicolon' ] );
	}

	public static function provideErrors(): array {
		$bars = self::BARS;
		$slices = self::SLICES;
		return [
			'unknown type' => [ 'inpageplots-error-unknown-type', $bars, [ 'type' => 'scatter' ] ],
			'unknown attribute' => [ 'inpageplots-error-unknown-attribute', $bars, [ 'colour' => 'red' ] ],
			'attribute of other type' => [ 'inpageplots-error-unknown-attribute', $bars, [ 'smooth' => 'yes' ] ],
			'hole on pie' => [ 'inpageplots-error-unknown-attribute', $slices, [ 'type' => 'pie', 'hole' => '40' ] ],
			'no data' => [ 'inpageplots-error-no-data', "\n# only a comment\n", [] ],
			'no rows' => [ 'inpageplots-error-no-rows', "Q,A", [] ],
			'one column' => [ 'inpageplots-error-header-columns', "Q\nx", [] ],
			'empty header' => [ 'inpageplots-error-empty-header', "Q,A,\nx,1,2", [] ],
			'duplicate header' => [ 'inpageplots-error-duplicate-header', "Q,A,A\nx,1,2", [] ],
			'row length' => [ 'inpageplots-error-row-length', "Q,A,B\nx,1", [] ],
			'bad value' => [ 'inpageplots-error-bad-value', "Q,A\nx,1 000", [] ],
			'reserved line' => [ 'inpageplots-error-reserved-line', "Q,A\n@mark x\nx,1", [] ],
			'unknown y2 series' => [ 'inpageplots-error-unknown-series', $bars, [ 'y2' => 'Team C' ] ],
			'all on y2' => [ 'inpageplots-error-y2-all', $bars, [ 'y2' => 'Team A,Team B' ] ],
			'unknown lines series' => [ 'inpageplots-error-unknown-series', $bars, [ 'lines' => 'Team C' ] ],
			'range' => [ 'inpageplots-error-range', $bars, [ 'ymin' => '10', 'ymax' => '5' ] ],
			'pie columns' => [ 'inpageplots-error-labelvalue-columns', $bars, [ 'type' => 'pie' ] ],
			'pie negative' => [ 'inpageplots-error-negative', "L,V\na,-1", [ 'type' => 'pie' ] ],
			'pie duplicate label' => [ 'inpageplots-error-duplicate-label', "L,V\na,1\na,2", [ 'type' => 'pie' ] ],
			'unknown slice' => [ 'inpageplots-error-unknown-slice', $slices,
				[ 'type' => 'pie', 'explode' => 'Medium' ] ],
			'explode offset range' => [ 'inpageplots-error-bad-int', $slices,
				[ 'type' => 'pie', 'explodeoffset' => '41' ] ],
		];
	}

	/**
	 * @dataProvider provideErrors
	 */
	public function testErrors( string $key, string $input, array $args ): void {
		$this->assertPlotError( $key, $input, $args );
	}

	public function testErrorLine(): void {
		$e = $this->assertPlotError( 'inpageplots-error-row-length', "# c\nQ,A,B\nx,1,2\n\ny,1", [] );
		$this->assertSame( 5, $e->getLineNumber() );
		$this->assertSame( [ 2, 3 ], $e->getParams() );
	}

	public function testLimits(): void {
		$this->assertPlotError( 'inpageplots-error-input-too-large', self::BARS, [], [ 'maxInputSize' => 10 ] );
		$this->assertPlotError( 'inpageplots-error-too-many-series', self::BARS, [], [ 'maxSeries' => 1 ] );
		$this->assertPlotError( 'inpageplots-error-too-many-points', self::BARS, [], [ 'maxDataPoints' => 5 ] );
		$this->assertPlotError( 'inpageplots-error-too-many-series', self::SLICES,
			[ 'type' => 'pie' ], [ 'maxSeries' => 2 ] );
	}

	/**
	 * A chart type registered from outside the extension needs no change to
	 * the parser or the existing chart types.
	 */
	public function testRegisteredChartType(): void {
		$funnel = new class extends AbstractChartType {
			public function getName(): string {
				return 'funnel';
			}

			public function getLayout(): DataLayout {
				return new LabelValueLayout();
			}

			public function getAttributeNames(): array {
				return array_merge( self::COMMON_ATTRIBUTES, [ 'neck' ] );
			}

			public function getOwnAttributes(): array {
				return [ new AttributeDefinition( 'neck', AttributeDefinition::INT, 30, [], 0, 100 ) ];
			}

			public function getClientModules(): array {
				return [ 'ext.test.funnel' ];
			}
		};
		$parser = $this->newParser( [], [ 'funnel' => $funnel ] );
		$spec = $parser->parse( self::SLICES, [ 'type' => 'funnel', 'neck' => '40' ] );
		$this->assertSame( 'funnel', $spec->type );
		$this->assertSame( 40, $spec->getOption( 'neck' ) );
		$this->assertSame( 30, $parser->parse( self::SLICES, [ 'type' => 'funnel' ] )->getOption( 'neck' ) );
		// The new attribute is not accepted by other chart types
		$this->expectException( PlotException::class );
		$parser->parse( self::SLICES, [ 'type' => 'pie', 'neck' => '40' ] );
	}
}
