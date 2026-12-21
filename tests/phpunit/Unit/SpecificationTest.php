<?php

namespace MediaWiki\Extension\InPagePlots\Tests\Unit;

use MediaWiki\Extension\InPagePlots\AttributeSchema;
use MediaWikiUnitTestCase;

/**
 * The attribute reference in the specification must match the code.
 *
 * @coversNothing
 */
class SpecificationTest extends MediaWikiUnitTestCase {

	private const SPEC = __DIR__ . '/../../../docs/InPagePlots_Specification.md';

	/**
	 * @return array attribute => list of chart types, from the Attributes table
	 */
	private function getDocumentedAttributes(): array {
		$text = file_get_contents( self::SPEC );
		$start = strpos( $text, '| Attribute | Applies to |' );
		$this->assertNotFalse( $start, 'Attributes table found' );
		$documented = [];
		foreach ( array_slice( explode( "\n", substr( $text, $start ) ), 2 ) as $line ) {
			if ( !str_starts_with( $line, '|' ) ) {
				break;
			}
			$cells = array_map( 'trim', explode( '|', trim( $line, '|' ) ) );
			preg_match_all( '/`([a-z0-9]+)`/', $cells[0], $names );
			$types = $cells[1] === 'all'
				? [ 'bar', 'line', 'area', 'pie', 'donut' ]
				: array_map( 'trim', explode( ',', $cells[1] ) );
			foreach ( $names[1] as $name ) {
				$documented[$name] = $types;
			}
		}
		return $documented;
	}

	public function testAttributeTableMatchesCode(): void {
		$documented = $this->getDocumentedAttributes();
		$registry = PlotParserTest::newRegistry();
		$schema = AttributeSchema::newCore( 400, 'collapsed' );

		$fromCode = [ 'type' => [ 'bar', 'line', 'area', 'pie', 'donut' ] ];
		foreach ( $registry->getNames() as $typeName ) {
			$chartType = $registry->get( $typeName );
			$typeSchema = $schema->withAdded( $chartType->getOwnAttributes() );
			foreach ( $chartType->getAttributeNames() as $name ) {
				$this->assertNotNull( $typeSchema->get( $name ), "$name is declared" );
				$fromCode[$name][] = $typeName;
			}
		}
		ksort( $documented );
		ksort( $fromCode );
		$this->assertSame( array_keys( $fromCode ), array_keys( $documented ), 'Attribute names' );
		foreach ( $fromCode as $name => $types ) {
			sort( $types );
			$docTypes = $documented[$name];
			sort( $docTypes );
			$this->assertSame( $types, $docTypes, "Chart types for $name" );
		}
	}
}
