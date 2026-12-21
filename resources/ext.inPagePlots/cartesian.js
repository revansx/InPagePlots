/**
 * Builder for charts with axes: bar, line and area.
 */
'use strict';

const common = require( './common.js' );
const format = require( './format.js' );

/**
 * Values as shares of each category's total, for 100 % stacking. Series on
 * the second axis are not stacked and keep their values.
 *
 * @param {Object[]} series PlotSpec series
 * @param {Set} onY2 Names of series on the second axis
 * @return {Array[]} Per series, per category: { value, raw } or null
 */
function toPercent( series, onY2 ) {
	const categories = series.length ? series[ 0 ].values.length : 0;
	const totals = [];
	for ( let i = 0; i < categories; i++ ) {
		totals[ i ] = series.reduce(
			( sum, s ) => sum + ( onY2.has( s.name ) ? 0 : Math.abs( s.values[ i ] || 0 ) ),
			0
		);
	}
	return series.map( ( s ) => s.values.map( ( v, i ) => {
		if ( v === null ) {
			return null;
		}
		if ( onY2.has( s.name ) ) {
			return { value: v, raw: v };
		}
		return { value: totals[ i ] ? v / totals[ i ] * 100 : 0, raw: v };
	} ) );
}

/**
 * Category axis labels. In the narrow layout, labels that do not fit side by
 * side are turned 45° and shortened with an ellipsis; the full label stays
 * in the tooltip.
 *
 * @param {string[]} categories
 * @param {boolean} horizontal
 * @param {Object} m Margins
 * @param {Object} ctx
 * @return {Object}
 */
function categoryLabels( categories, horizontal, m, ctx ) {
	if ( !ctx.narrow ) {
		return { hideOverlap: true };
	}
	if ( horizontal ) {
		return { width: 90, overflow: 'truncate', fontSize: 10 };
	}
	const plotWidth = ( ctx.width || 360 ) - m.left - m.right - 40;
	const perCategory = plotWidth / Math.max( 1, categories.length );
	const longest = categories.reduce( ( max, c ) => Math.max( max, String( c ).length ), 0 );
	// About 6 pixels per character at 10 px
	if ( longest * 6 <= perCategory ) {
		return { fontSize: 10, hideOverlap: true };
	}
	return { rotate: 45, width: 90, overflow: 'truncate', fontSize: 10, interval: 'auto' };
}

/**
 * @param {Object} spec PlotSpec
 * @param {Object} ctx { narrow, lang, reducedMotion }
 * @return {Object} ECharts option
 */
function build( spec, ctx ) {
	const o = spec.options;
	const d = spec.data;
	const type = spec.type;
	const stacked = o.stacked || 'none';
	const percent = stacked === 'percent';
	const horizontal = !!o.horizontal;
	const onY2 = new Set( o.y2 || [] );
	const asLines = new Set( o.lines || [] );
	const formatValue = format.makeValueFormatter( o, ctx.lang );
	const formatPercent = format.makePercentFormatter( ctx.lang );
	const values = percent ?
		toPercent( d.series, onY2 ) :
		d.series.map( ( s ) => s.values.map( ( v ) => v === null ? null : { value: v, raw: v } ) );

	const option = common.buildBase( spec, ctx );
	const m = common.margins( o, ctx );
	option.grid = {
		top: m.top,
		bottom: m.bottom,
		left: m.left,
		right: m.right,
		outerBoundsMode: 'same',
		outerBoundsContain: 'all'
	};

	option.series = d.series.map( ( s, i ) => {
		const secondAxis = onY2.has( s.name );
		const kind = type === 'bar' && !asLines.has( s.name ) ? 'bar' : 'line';
		const item = {
			name: s.name,
			type: kind,
			data: values[ i ],
			connectNulls: false
		};
		item[ horizontal ? 'xAxisIndex' : 'yAxisIndex' ] = secondAxis ? 1 : 0;
		const stacks = stacked !== 'none' && !secondAxis && ( type === 'area' || kind === 'bar' );
		if ( stacks ) {
			item.stack = 'total';
		}
		if ( kind === 'line' ) {
			item.smooth = type !== 'bar' && !!o.smooth;
			item.showSymbol = type === 'bar' ? true : !!o.markers;
			item.symbolSize = 6;
		}
		if ( type === 'area' ) {
			item.areaStyle = { opacity: stacks ? 0.85 : 0.35 };
		}
		if ( o.labels ) {
			item.label = {
				show: true,
				position: kind === 'bar' ? ( stacks ? 'inside' : ( horizontal ? 'right' : 'top' ) ) : 'top',
				fontSize: ctx.narrow ? 10 : 11,
				formatter: ( p ) => ( percent && !secondAxis ) ?
					formatPercent( p.value ) :
					formatValue( p.data && p.data.raw )
			};
			item.labelLayout = { hideOverlap: true };
		}
		return item;
	} );

	const categoryAxis = {
		type: 'category',
		data: d.categories,
		name: o.xlabel || '',
		nameLocation: 'middle',
		nameGap: horizontal ? 0 : 28,
		boundaryGap: type === 'bar',
		axisLabel: categoryLabels( d.categories, horizontal, m, ctx ),
		axisTick: { alignWithLabel: true }
	};
	if ( horizontal ) {
		// First category at the top, as written
		categoryAxis.inverse = true;
		categoryAxis.nameRotate = 90;
		categoryAxis.nameGap = 12;
	}

	const valueAxis = ( name, min, max, isPercent ) => ( {
		type: 'value',
		name: name || '',
		nameLocation: horizontal ? 'middle' : 'end',
		nameGap: horizontal ? 28 : 12,
		nameTextStyle: horizontal ? {} : { align: 'left' },
		min: isPercent ? 0 : ( min === null ? undefined : min ),
		max: isPercent ? 100 : ( max === null ? undefined : max ),
		axisLabel: {
			fontSize: ctx.narrow ? 10 : 12,
			formatter: isPercent ? ( v ) => formatPercent( v ) : ( v ) => formatValue( v )
		}
	} );
	const valueAxes = [ valueAxis( o.ylabel, o.ymin, o.ymax, percent ) ];
	if ( onY2.size ) {
		// On the right, or along the top when the bars are horizontal
		const second = valueAxis( o.y2label, o.y2min, o.y2max, false );
		second.position = horizontal ? 'top' : 'right';
		second.splitLine = { show: false };
		if ( !horizontal ) {
			second.nameTextStyle = { align: 'right' };
		}
		valueAxes.push( second );
	}
	option.xAxis = horizontal ? valueAxes : categoryAxis;
	option.yAxis = horizontal ? categoryAxis : valueAxes;

	option.tooltip = {
		trigger: 'axis',
		triggerOn: 'mousemove|click',
		confine: true,
		axisPointer: { type: type === 'bar' ? 'shadow' : 'line' },
		formatter: ( params ) => {
			const list = Array.isArray( params ) ? params : [ params ];
			if ( !list.length ) {
				return '';
			}
			const shownPoints = list.filter( ( p ) => p.data !== null && p.data !== undefined );
			const lines = shownPoints.map( ( p ) => {
				const raw = formatValue( p.data.raw );
				const shown = ( percent && !onY2.has( p.seriesName ) ) ?
					formatPercent( p.data.value ) + ' (' + raw + ')' :
					raw;
				return p.marker + common.escape( p.seriesName ) +
					': <b>' + common.escape( shown ) + '</b>';
			} );
			return '<div>' + common.escape( list[ 0 ].name ) + '</div>' + lines.join( '<br>' );
		}
	};
	return option;
}

module.exports = { build, toPercent, categoryLabels };
