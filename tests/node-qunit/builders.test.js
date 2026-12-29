'use strict';

const cartesian = require( '../../resources/ext.inPagePlots/cartesian.js' );
const pie = require( '../../resources/ext.inPagePlots/pie.js' );
const pieLabels = require( '../../resources/ext.inPagePlots/pieLabels.js' );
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
	assert.strictEqual( Math.round( series.radius[ 0 ] / series.radius[ 1 ] * 1000 ), 400 );
	assert.strictEqual( series.startAngle, 0 );
	assert.false( series.clockwise );
	assert.strictEqual( series.selectedMode, 'multiple' );
	assert.strictEqual( series.selectedOffset, 20 );
	assert.deepEqual( series.data.map( ( d ) => d.selected ), [ false, true ] );
	assert.true( series.itemStyle.shadowBlur > 0 );
	assert.deepEqual( pie.explodedIndexes( pieSpec( 'pie', { explode: [ 'b' ] } ) ), [ 1 ] );

	const plain = pie.build( pieSpec( 'pie' ), CTX ).series[ 0 ];
	assert.strictEqual( typeof plain.radius, 'number', 'pie has one radius' );
	assert.false( plain.selectedMode );
	assert.strictEqual( plain.itemStyle, undefined, 'no shadow by default' );
} );

QUnit.test( 'pie labels and tooltip', ( assert ) => {
	const options = { labels: true, unit: ' kg' };
	const textOfA = ( more ) => pie.build( pieSpec( 'pie', Object.assign( more, options ) ), CTX )
		.series[ 0 ].label.formatter( { name: 'a' } );
	assert.strictEqual( textOfA( {} ), 'a\n1 kg (25%)', 'inside' );
	assert.strictEqual( textOfA( { labelsinside: 'no' } ), 'a: 1 kg (25%)', 'called out' );
	const option = pie.build( pieSpec( 'pie', options ), CTX );
	const tip = option.tooltip.formatter( { name: ATTACK, value: 1, percent: 25, marker: '' } );
	assert.false( tip.includes( '<img' ) );
} );

QUnit.module( 'pie labels' );

/** Two large slices and eight thin ones with long names */
const MANY = [ { label: 'Big', value: 50 }, { label: 'Second', value: 34 } ].concat(
	[ 1, 2, 3, 4, 5, 6, 7, 8 ].map( ( n ) => ( { label: `Rather long label number ${ n }`, value: 2 } ) )
);

/**
 * @param {Object} options
 * @param {Object} [ctx]
 * @param {Object[]} [items]
 * @return {Object} { series, height, texts: by slice, null where not labelled }
 */
function buildLabels( options, ctx, items ) {
	const spec = pieSpec( options.hole ? 'donut' : 'pie', options );
	spec.data.items = items || MANY;
	let height = null;
	const series = pie.build( spec, Object.assign( {}, ctx || CTX, { setHeight: ( h ) => {
		height = h;
	} } ) ).series[ 0 ];
	const texts = {};
	series.data.forEach( ( d ) => {
		const isShown = series.label.show && !( d.label && d.label.show === false );
		texts[ d.name ] = isShown ? series.label.formatter( { name: d.name } ) : null;
	} );
	return { series, height, texts };
}
const insideNames = ( series ) => series.data
	.filter( ( d ) => d.label && d.label.position === 'inside' ).map( ( d ) => d.name );

QUnit.test( 'slicelabels', ( assert ) => {
	const shown = ( built ) => Object.values( built.texts ).filter( ( text ) => text !== null ).length;
	[ CTX, NARROW ].forEach( ( ctx ) => {
		assert.strictEqual( shown( buildLabels( { slicelabels: 'yes' }, ctx ) ), 10, 'yes labels every slice' );
		assert.strictEqual( shown( buildLabels( { slicelabels: 'no' }, ctx ) ), 0, 'no labels none' );
	} );
	assert.strictEqual( shown( buildLabels( {} ) ), 10, 'auto labels every slice of a wide chart' );
	const narrow = buildLabels( { slicelabels: 'auto' }, NARROW );
	assert.deepEqual( insideNames( narrow.series ), [ 'Big', 'Second' ] );
	assert.strictEqual( shown( narrow ), 2, 'auto has no call-outs in a narrow chart' );
	assert.strictEqual( shown( buildLabels( { labelsinside: 'no' }, NARROW ) ), 0 );

	const none = { percent: false, labels: false };
	assert.strictEqual( shown( buildLabels( none ) ), 0, 'nothing to show' );
	assert.strictEqual( buildLabels( Object.assign( { slicelabels: 'yes' }, none ) ).texts.Big, 'Big', 'names only' );
} );

QUnit.test( 'labelsinside', ( assert ) => {
	assert.deepEqual( insideNames( buildLabels( { labelsinside: 'no' } ).series ), [] );
	assert.deepEqual( insideNames( buildLabels( { labelsinside: 'auto' } ).series ), [ 'Big', 'Second' ] );

	const items = [ { label: 'A name much too long for its slice', value: 15 }, { label: 'b', value: 84 },
		{ label: 'thin', value: 1 } ];
	const yes = buildLabels( { labelsinside: 'yes', labels: true }, CTX, items );
	assert.strictEqual( yes.texts[ items[ 0 ].label ], '15%', 'shortened to the share' );
	assert.strictEqual( yes.texts.b, 'b\n84 (84%)' );
	assert.deepEqual( insideNames( yes.series ), [ items[ 0 ].label, 'b' ], 'the thin slice is called out' );
	const values = buildLabels( { labelsinside: 'yes', labels: true, percent: false }, CTX, items );
	assert.strictEqual( values.texts[ items[ 0 ].label ], '15', 'shortened to the value' );
} );

QUnit.test( 'room for labels', ( assert ) => {
	const low = Object.assign( {}, NARROW, { height: 200 } );
	assert.strictEqual( buildLabels( {}, low ).height, 200, 'auto keeps the height' );
	const grown = buildLabels( { slicelabels: 'yes' }, low );
	assert.true( grown.height > 200 && grown.height <= 1200, `yes grows to ${ grown.height }` );
	assert.true( grown.series.radius >= 60, `disc of ${ grown.series.radius }` );
	assert.strictEqual( buildLabels( { slicelabels: 'yes' }, CTX, [ { label: 'a', value: 1 } ] ).height, 400,
		'no taller than needed' );
} );

QUnit.test( 'hidden slices, zeros and colours', ( assert ) => {
	const spec = pieSpec( 'pie', { colors: [ '#000000', '#f0e442' ] } );
	const light = pie.build( spec, CTX ).series[ 0 ].data.map( ( d ) => d.label.color );
	assert.deepEqual( light, [ '#fff', '#000' ], 'readable on the slice' );
	const dark = pie.build( spec, Object.assign( { color: 'rgb(234, 236, 240)' }, CTX ) ).series[ 0 ].data[ 0 ];
	assert.strictEqual( dark.label.color, '#000', 'black slices are light grey on a dark page' );

	const hidden = pie.build( spec, Object.assign( { hidden: [ 'b' ] }, CTX ) );
	assert.deepEqual( hidden.legend.selected, { b: false } );
	assert.strictEqual( hidden.series[ 0 ].label.formatter( { name: 'a' } ), 'a\n100%' );

	const zeros = buildLabels( {}, CTX, [ { label: 'x', value: 0 }, { label: 'y', value: 0 } ] );
	assert.deepEqual( zeros.texts, { x: 'x\n0%', y: 'y\n0%' } );
} );

QUnit.test( 'line breaks and fit', ( assert ) => {
	const measure = ( text ) => text.length;
	assert.deepEqual( pieLabels.wrap( 'one two three', 7, measure ), [ 'one two', 'three' ] );
	assert.deepEqual( pieLabels.wrap( 'a abcdefgh', 5, measure ), [ 'a', 'abcde', 'fgh' ] );
	const size = { width: 40, height: 30 };
	assert.strictEqual( pieLabels.findInside( { mid: 0, half: 0.05 }, size, 0, 100 ), null, 'thin slice' );
	assert.true( pieLabels.findInside( { mid: 0, half: 1 }, size, 0, 100 ) > 0 );
	assert.strictEqual( pieLabels.findInside( { mid: 0, half: 1 }, size, 80, 100 ), null, 'thin ring' );

	const boxes = [ { y: -90, height: 20 }, { y: 0, height: 20 }, { y: 5, height: 20 } ];
	assert.true( pieLabels.spread( boxes, 90 ) );
	assert.deepEqual( boxes.map( ( box ) => box.y ), [ -80, -7.5, 12.5 ], 'apart, and within the limits' );
	assert.false( pieLabels.spread( [ { y: 0, height: 20 }, { y: 0, height: 20 } ], 15 ), 'no room' );
} );

QUnit.module( 'common' );

QUnit.test( 'legend positions', ( assert ) => {
	assert.false( common.buildBase( pieSpec( 'pie', { legend: 'none' } ), CTX ).legend.show );
	assert.strictEqual( common.buildBase( pieSpec( 'pie', { legend: 'left' } ), CTX ).legend.left, 0 );
	assert.true( common.buildBase( pieSpec( 'pie', { legend: 'top', title: 'T' } ), CTX ).legend.top > 0 );
	assert.true( common.isNarrow( 599 ) );
	assert.false( common.isNarrow( 600 ) );
} );
