<?php

namespace MediaWiki\Extension\InPagePlots\Tests\Unit;

use MediaWiki\Extension\InPagePlots\AttributeDefinition;
use MediaWiki\Extension\InPagePlots\AttributeSchema;
use MediaWiki\Extension\InPagePlots\PlotException;
use MediaWikiUnitTestCase;

/**
 * @covers \MediaWiki\Extension\InPagePlots\AttributeSchema
 * @covers \MediaWiki\Extension\InPagePlots\AttributeDefinition
 * @covers \MediaWiki\Extension\InPagePlots\ColorNames
 */
class AttributeSchemaTest extends MediaWikiUnitTestCase {

	private function coerce( string $name, string $raw ) {
		$schema = AttributeSchema::newCore( 400, 'collapsed' );
		return $schema->coerce( $schema->get( $name ), $raw );
	}

	public static function provideValid(): array {
		return [
			'bare bool' => [ 'labels', '', true ],
			'yes' => [ 'labels', 'Yes', true ],
			'no' => [ 'labels', 'no', false ],
			'stacked bare' => [ 'stacked', '', 'normal' ],
			'stacked percent' => [ 'stacked', 'PERCENT', 'percent' ],
			'stacked no' => [ 'stacked', 'no', 'none' ],
			'enum case' => [ 'legend', 'Top', 'top' ],
			'yes/no/auto bare' => [ 'slicelabels', '', 'yes' ],
			'yes/no/auto yes' => [ 'labelsinside', 'Yes', 'yes' ],
			'yes/no/auto no' => [ 'labelsinside', 'no', 'no' ],
			'yes/no/auto auto' => [ 'slicelabels', ' AUTO ', 'auto' ],
			'int' => [ 'height', '250', 250 ],
			'int bounds' => [ 'start', '359', 359 ],
			'number' => [ 'ymin', '-2.5e3', -2500.0 ],
			'text trimmed' => [ 'title', '  Hello <b>  ', 'Hello <b>' ],
			'unit with leading space kept' => [ 'unit', ' kg', ' kg' ],
			'letter unit gets a space' => [ 'unit', 'kg', ' kg' ],
			'non-Latin letter unit gets a space' => [ 'unit', 'µs', ' µs' ],
			'percent unit gets no space' => [ 'unit', '%', '%' ],
			'degree unit gets no space' => [ 'unit', '°', '°' ],
			'currency symbol gets no space' => [ 'unit', '€', '€' ],
			'names' => [ 'y2', ' Cost , Price ,, ', [ 'Cost', 'Price' ] ],
			'colors' => [ 'colors', '#ABC, red ,#00ff00', [ '#abc', 'red', '#00ff00' ] ],
		];
	}

	/**
	 * @dataProvider provideValid
	 */
	public function testValid( string $name, string $raw, $expected ): void {
		$this->assertSame( $expected, $this->coerce( $name, $raw ) );
	}

	public static function provideInvalid(): array {
		return [
			'bool' => [ 'labels', 'maybe', 'inpageplots-error-bad-bool' ],
			'enum' => [ 'legend', 'middle', 'inpageplots-error-bad-enum' ],
			'stacked' => [ 'stacked', 'sometimes', 'inpageplots-error-bad-enum' ],
			'yes/no/auto' => [ 'slicelabels', 'always', 'inpageplots-error-bad-enum' ],
			'int low' => [ 'height', '149', 'inpageplots-error-bad-int' ],
			'int high' => [ 'hole', '81', 'inpageplots-error-bad-int' ],
			'int not number' => [ 'height', '20px', 'inpageplots-error-bad-int' ],
			'int fraction' => [ 'decimals', '1.5', 'inpageplots-error-bad-int' ],
			'number' => [ 'ymax', '1,000', 'inpageplots-error-bad-number' ],
			'color' => [ 'colors', 'red,url(x)', 'inpageplots-error-bad-color' ],
			'color hex length' => [ 'colors', '#abcd', 'inpageplots-error-bad-color' ],
		];
	}

	/**
	 * @dataProvider provideInvalid
	 */
	public function testInvalid( string $name, string $raw, string $key ): void {
		$this->expectException( PlotException::class );
		$this->expectExceptionMessage( $key );
		$this->coerce( $name, $raw );
	}

	public function testParseNumber(): void {
		$this->assertSame( 12.0, AttributeSchema::parseNumber( '12' ) );
		$this->assertSame( 0.25, AttributeSchema::parseNumber( '.25' ) );
		$this->assertSame( 1200000.0, AttributeSchema::parseNumber( '1.2e6' ) );
		foreach ( [ '', '1,000', '12%', '$5', 'NaN', 'INF', '1e999', '0x10', '1 000' ] as $bad ) {
			$this->assertNull( AttributeSchema::parseNumber( $bad ), $bad );
		}
	}

	public function testWithAddedLeavesOriginal(): void {
		$schema = AttributeSchema::newCore( 400, 'collapsed' );
		$more = $schema->withAdded( [ new AttributeDefinition( 'extra', AttributeDefinition::TEXT ) ] );
		$this->assertNotNull( $more->get( 'extra' ) );
		$this->assertNull( $schema->get( 'extra' ) );
	}

	public function testConfiguredDefaults(): void {
		$schema = AttributeSchema::newCore( 300, 'open', 'dark' );
		$this->assertSame( 300, $schema->get( 'height' )->default );
		$this->assertSame( 'open', $schema->get( 'table' )->default );
		$this->assertSame( 'dark', $schema->get( 'mode' )->default );
		$this->assertSame( 'auto', $schema->get( 'slicelabels' )->default );
		$this->assertSame( 'auto', $schema->get( 'labelsinside' )->default );
	}

	public static function provideYesNoAutoSettings(): array {
		return [
			[ 'yes', 'yes' ], [ 'No', 'no' ], [ 'auto', 'auto' ],
			[ true, 'yes' ], [ false, 'no' ], [ 'sometimes', 'auto' ], [ null, 'auto' ],
		];
	}

	/**
	 * @dataProvider provideYesNoAutoSettings
	 */
	public function testYesNoAutoSettings( $setting, string $expected ): void {
		$schema = AttributeSchema::newCore( 400, 'collapsed', 'auto', $setting, $setting );
		$this->assertSame( $expected, $schema->get( 'slicelabels' )->default );
		$this->assertSame( $expected, $schema->get( 'labelsinside' )->default );
	}
}
