'use strict';

const cartesian = require( '../../resources/ext.inPagePlots/cartesian.js' );
const pie = require( '../../resources/ext.inPagePlots/pie.js' );
const format = require( '../../resources/ext.inPagePlots/format.js' );
const common = require( '../../resources/ext.inPagePlots/common.js' );

const CTX = { narrow: false, width: 700, height: 400, lang: 'en', reducedMotion: true };
const NARROW = Object.assign( {}, CTX, { narrow: true, width: 360 } );
const ATTACK = '<img src=x onerror=alert(1)> {a} {b|c}';

function cartesianSpec( type, options, series, categories ) {
	return {
		version: 1,
		type,
		options: Object.assign( {
			title: null, subtitle: null, height: 400, legend: 'bottom', colors: [ '#111', '#222', '#333' ],
			labels: false, unit: '', decimals: null, xlabel: null, ylabel: null, ymin: null, ymax: null,
			y2: [], y2label: null, y2min: null, y2max: null, stacked: 'none', horizontal: false, lines: [],
			smooth: false, markers: true
		}, options ),
		data: {
			layout: 'category',
			header: 'Q',
			categories: categories || [ 'Q1', 'Q2' ],
			series: series || [ { name: 'A', values: [ 1, 3 ] }, { name: 'B', values: [ 3, null ] } ]
		}
	};
}

function pieSpec( type, options ) {
	return {
		version: 1,
		type,
		options: Object.assign( {
			title: null, subtitle: null, height: 400, legend: 'right', colors: [ '#111' ], labels: false,
			unit: '', decimals: null, percent: true, explode: [], explodeoffset: 10, start: 0,
			direction: 'clockwise', shadow: false, hole: 50
		}, options ),
		data: {
			layout: 'labelvalue',
			labelHeader: 'L',
			valueHeader: 'V',
			items: [ { label: 'a', value: 1 }, { label: 'b', value: 3 } ]
		}
	};
}

QUnit.module( 'format' );

QUnit.test( 'value formatter', ( assert ) => {
	assert.strictEqual( format.makeValueFormatter( { unit: ' kg', decimals: null }, 'en' )( 1234.5 ), '1,234.5 kg' );
	assert.strictEqual( format.makeValueFormatter( { unit: '', decimals: 2 }, 'en' )( 3 ), '3.00' );
	assert.strictEqual( format.makeValueFormatter( { unit: '', decimals: null }, 'de' )( 1234.5 ), '1.234,5' );
	assert.strictEqual( format.makeValueFormatter( {}, 'en' )( null ), '' );
	assert.strictEqual( format.makeValueFormatter( {}, 'not a language!' )( 2 ), '2', 'bad language falls back' );
} );

QUnit.test( 'percent formatter', ( assert ) => {
	assert.strictEqual( format.makePercentFormatter( 'en' )( 42.54 ), '42.5%' );
} );

QUnit.module( 'cartesian' );

QUnit.test( 'grouped bars', ( assert ) => {
	const option = cartesian.build( cartesianSpec( 'bar' ), CTX );
	assert.deepEqual( option.series.map( ( s ) => s.type ), [ 'bar', 'bar' ] );
	assert.strictEqual( option.series[ 0 ].stack, undefined );
	assert.deepEqual( option.series[ 1 ].data, [ { value: 3, raw: 3 }, null ], 'empty cell is null' );
	assert.strictEqual( option.xAxis.type, 'category' );
	assert.deepEqual( option.xAxis.data, [ 'Q1', 'Q2' ] );
	assert.deepEqual( option.color, [ '#111', '#222', '#333' ] );
	assert.false( option.aria.enabled );
} );

QUnit.test( 'stacked and horizontal bars', ( assert ) => {
	const option = cartesian.build( cartesianSpec( 'bar', { stacked: 'normal', horizontal: true } ), CTX );
	assert.strictEqual( option.series[ 0 ].stack, 'total' );
	assert.strictEqual( option.yAxis.type, 'category' );
	assert.true( option.yAxis.inverse, 'first category at the top' );
	assert.strictEqual( option.xAxis[ 0 ].type, 'value' );
} );

QUnit.test( '100 % stacking', ( assert ) => {
	const values = cartesian.toPercent( [ { name: 'A', values: [ 1, 3 ] }, { name: 'B', values: [ 3, null ] } ], new Set() );
	assert.deepEqual( values[ 0 ], [ { value: 25, raw: 1 }, { value: 100, raw: 3 } ] );
	assert.deepEqual( values[ 1 ], [ { value: 75, raw: 3 }, null ] );
	const option = cartesian.build( cartesianSpec( 'area', { stacked: 'percent' } ), CTX );
	assert.strictEqual( option.yAxis[ 0 ].max, 100 );
	assert.strictEqual( option.series[ 0 ].stack, 'total' );
	assert.true( !!option.series[ 0 ].areaStyle );
} );

QUnit.test( 'lines and second axis', ( assert ) => {
	const spec = cartesianSpec( 'bar', { lines: [ 'B' ], y2: [ 'B' ], y2label: 'Cost', stacked: 'normal' } );
	const option = cartesian.build( spec, CTX );
	assert.strictEqual( option.series[ 1 ].type, 'line' );
	assert.strictEqual( option.series[ 1 ].yAxisIndex, 1 );
	assert.strictEqual( option.series[ 1 ].stack, undefined, 'second axis is not stacked' );
	assert.strictEqual( option.yAxis.length, 2 );
	assert.strictEqual( option.yAxis[ 1 ].position, 'right' );
	assert.strictEqual( option.yAxis[ 1 ].name, 'Cost' );
} );

QUnit.test( 'horizontal bars with lines and second axis', ( assert ) => {
	const spec = cartesianSpec( 'bar', { horizontal: true, lines: [ 'B' ], y2: [ 'B' ] } );
	const option = cartesian.build( spec, CTX );
	assert.strictEqual( option.series[ 1 ].type, 'line' );
	assert.strictEqual( option.series[ 1 ].xAxisIndex, 1 );
	assert.strictEqual( option.xAxis.length, 2 );
	assert.strictEqual( option.xAxis[ 1 ].position, 'top' );
	assert.strictEqual( option.yAxis.type, 'category' );
} );

QUnit.test( 'line options', ( assert ) => {
	const option = cartesian.build( cartesianSpec( 'line', { smooth: true, markers: false, ymin: 0, ymax: 10 } ), CTX );
	assert.true( option.series[ 0 ].smooth );
	assert.false( option.series[ 0 ].showSymbol );
	assert.false( option.series[ 0 ].connectNulls, 'gaps stay gaps' );
	assert.strictEqual( option.yAxis[ 0 ].min, 0 );
	assert.strictEqual( option.yAxis[ 0 ].max, 10 );
} );

QUnit.test( 'narrow layout', ( assert ) => {
	const long = cartesianSpec( 'bar', { legend: 'right' }, null, [ 'A very long category label', 'Another long one', 'Third', 'Fourth', 'Fifth' ] );
	const option = cartesian.build( long, NARROW );
	assert.strictEqual( option.xAxis.axisLabel.rotate, 45 );
	assert.strictEqual( option.xAxis.axisLabel.overflow, 'truncate' );
	assert.strictEqual( option.legend.type, 'scroll' );
	assert.strictEqual( option.legend.orient, 'horizontal', 'side legend moves below' );
	const short = cartesian.build( cartesianSpec( 'bar' ), NARROW );
	assert.strictEqual( short.xAxis.axisLabel.rotate, undefined, 'short labels are not turned' );
} );

QUnit.test( 'tooltips escape editor text', ( assert ) => {
	const spec = cartesianSpec( 'bar', { unit: ATTACK }, [ { name: ATTACK, values: [ 1 ] } ], [ ATTACK ] );
	const option = cartesian.build( spec, CTX );
	const html = option.tooltip.formatter( [ { name: ATTACK, seriesName: ATTACK, marker: '', data: { value: 1, raw: 1 } } ] );
	assert.false( html.includes( '<img' ), 'no markup from editor text' );
	assert.true( html.includes( '&lt;img' ) );
	assert.strictEqual( option.xAxis.axisLabel.formatter, undefined, 'category labels are plain text' );
} );

QUnit.test( 'value labels', ( assert ) => {
	const option = cartesian.build( cartesianSpec( 'bar', { labels: true, unit: '%' } ), CTX );
	assert.strictEqual( option.series[ 0 ].label.formatter( { value: 1, data: { value: 1, raw: 1 } } ), '1%' );
} );

QUnit.module( 'pie' );

QUnit.test( 'start angle', ( assert ) => {
	assert.strictEqual( pie.toEChartsAngle( 0 ), 90, '12 o\'clock' );
	assert.strictEqual( pie.toEChartsAngle( 90 ), 0, '3 o\'clock' );
	assert.strictEqual( pie.toEChartsAngle( 180 ), 270, '6 o\'clock' );
	assert.strictEqual( pie.toEChartsAngle( 270 ), 180, '9 o\'clock' );
} );

QUnit.test( 'pie and donut options', ( assert ) => {
	const option = pie.build( pieSpec( 'donut', {
		explode: [ 'b' ], explodeoffset: 20, start: 90, direction: 'counterclockwise', shadow: true, hole: 40
	} ), CTX );
	const series = option.series[ 0 ];
	assert.true( Array.isArray( series.radius ), 'donut has inner and outer radius' );
	assert.strictEqual( parseFloat( series.radius[ 0 ] ) / parseFloat( series.radius[ 1 ] ), 0.4 );
	assert.strictEqual( series.startAngle, 0 );
	assert.false( series.clockwise );
	assert.strictEqual( series.selectedMode, 'multiple' );
	assert.strictEqual( series.selectedOffset, 20 );
	assert.deepEqual( series.data.map( ( d ) => d.selected ), [ false, true ] );
	assert.true( series.itemStyle.shadowBlur > 0 );
	assert.deepEqual( pie.explodedIndexes( pieSpec( 'pie', { explode: [ 'b' ] } ) ), [ 1 ] );

	const plain = pie.build( pieSpec( 'pie' ), CTX ).series[ 0 ];
	assert.strictEqual( typeof plain.radius, 'string', 'pie has one radius' );
	assert.false( plain.selectedMode );
	assert.strictEqual( plain.itemStyle, undefined, 'no shadow by default' );
} );

QUnit.test( 'pie labels and tooltip', ( assert ) => {
	const option = pie.build( pieSpec( 'pie', { labels: true, unit: ' kg' } ), CTX );
	assert.strictEqual( option.series[ 0 ].label.formatter( { name: 'a', value: 1, percent: 25 } ), 'a: 1 kg (25%)' );
	const tip = option.tooltip.formatter( { name: ATTACK, value: 1, percent: 25, marker: '' } );
	assert.false( tip.includes( '<img' ) );
	assert.false( pie.build( pieSpec( 'pie' ), NARROW ).series[ 0 ].label.show, 'no slice labels at phone width' );
} );

QUnit.module( 'common' );

QUnit.test( 'legend positions', ( assert ) => {
	assert.false( common.buildBase( pieSpec( 'pie', { legend: 'none' } ), CTX ).legend.show );
	assert.strictEqual( common.buildBase( pieSpec( 'pie', { legend: 'left' } ), CTX ).legend.left, 0 );
	assert.true( common.buildBase( pieSpec( 'pie', { legend: 'top', title: 'T' } ), CTX ).legend.top > 0 );
	assert.true( common.isNarrow( 599 ) );
	assert.false( common.isNarrow( 600 ) );
} );
