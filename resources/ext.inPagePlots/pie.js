/**
 * Builder for pie and donut charts.
 */
'use strict';

const common = require( './common.js' );
const format = require( './format.js' );

/**
 * The spec's start angle (clockwise from 12 o'clock) as ECharts' start
 * angle (counterclockwise from 3 o'clock).
 *
 * @param {number} start
 * @return {number}
 */
function toEChartsAngle( start ) {
	return ( ( 90 - ( start || 0 ) ) % 360 + 360 ) % 360;
}

/**
 * Indexes of the slices to pull out.
 *
 * @param {Object} spec
 * @return {number[]}
 */
function explodedIndexes( spec ) {
	const names = new Set( spec.options.explode || [] );
	const indexes = [];
	spec.data.items.forEach( ( item, i ) => {
		if ( names.has( item.label ) ) {
			indexes.push( i );
		}
	} );
	return indexes;
}

/**
 * @param {Object} spec PlotSpec
 * @param {Object} ctx { narrow, lang, reducedMotion }
 * @return {Object} ECharts option
 */
function build( spec, ctx ) {
	const o = spec.options;
	const formatValue = format.makeValueFormatter( o, ctx.lang );
	const formatPercent = format.makePercentFormatter( ctx.lang );
	const exploded = new Set( explodedIndexes( spec ) );
	const option = common.buildBase( spec, ctx );
	const m = common.margins( o, ctx );

	// Fit the disc between the title and legend. ECharts measures the radius
	// as a share of half the smaller side, and the centre as a share of
	// each side.
	const width = ctx.width || 600;
	const height = ctx.height || 400;
	const showLabels = !!( o.labels || o.percent ) && !ctx.narrow;
	const room = Math.max( 40, height - m.top - m.bottom );
	const cap = showLabels ? 60 : 75;
	const radius = Math.max( 15, Math.min( cap, room / Math.min( width, height ) * 100 * 0.9 ) );
	const cx = 50 + ( m.left - m.right ) / 2 / width * 100;
	const cy = ( m.top + ( height - m.bottom ) ) / 2 / height * 100;

	const label = ( p ) => {
		let text = p.name;
		if ( o.labels ) {
			text += ': ' + formatValue( p.value );
		}
		if ( o.percent ) {
			text += ' (' + formatPercent( p.percent ) + ')';
		}
		return text;
	};

	const series = {
		type: 'pie',
		radius: spec.type === 'donut' ?
			[ ( radius * ( o.hole || 50 ) / 100 ).toFixed( 1 ) + '%', radius.toFixed( 1 ) + '%' ] :
			radius.toFixed( 1 ) + '%',
		center: [ cx.toFixed( 1 ) + '%', cy.toFixed( 1 ) + '%' ],
		startAngle: toEChartsAngle( o.start ),
		clockwise: o.direction !== 'counterclockwise',
		selectedMode: exploded.size ? 'multiple' : false,
		selectedOffset: o.explodeoffset || 10,
		avoidLabelOverlap: true,
		label: {
			show: showLabels,
			formatter: label,
			fontSize: 12
		},
		labelLine: { show: showLabels },
		data: spec.data.items.map( ( item, i ) => ( {
			name: item.label,
			value: item.value,
			selected: exploded.has( i )
		} ) )
	};
	if ( o.shadow ) {
		series.itemStyle = {
			shadowBlur: 10,
			shadowOffsetX: 2,
			shadowOffsetY: 4,
			shadowColor: 'rgba( 0, 0, 0, 0.3 )'
		};
	}
	option.series = [ series ];

	option.tooltip = {
		trigger: 'item',
		triggerOn: 'mousemove|click',
		confine: true,
		formatter: ( p ) => {
			let text = formatValue( p.value );
			if ( o.percent ) {
				text += ' (' + formatPercent( p.percent ) + ')';
			}
			return p.marker + common.escape( p.name ) + ': <b>' + common.escape( text ) + '</b>';
		}
	};
	return option;
}

module.exports = { build, toEChartsAngle, explodedIndexes };
