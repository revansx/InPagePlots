/**
 * Builder for pie and donut charts.
 */
'use strict';

const common = require( './common.js' );
const format = require( './format.js' );
const theme = require( './theme.js' );
const canvas = require( './canvas.js' );
const pieLabels = require( './pieLabels.js' );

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
 * ECharts keeps a separate label position for slices that are pulled out,
 * which labelLayout does not change.
 *
 * @param {Object} element The slice as drawn by ECharts
 * @param {Object} slice
 * @param {Object} label
 */
function movePulledLabel( element, slice, label ) {
	const text = element && element.getTextContent();
	if ( text ) {
		Object.assign( text.ensureState( 'select' ), {
			x: label.x + slice.offset * Math.cos( slice.mid ),
			y: label.y + slice.offset * Math.sin( slice.mid )
		} );
	}
}

/**
 * @param {Object} spec PlotSpec
 * @param {Object} ctx { narrow, width, height, lang, reducedMotion, fontFamily,
 *  color: text colour of a dark page, hidden: slices hidden with the legend,
 *  setHeight: asks for a chart of another height,
 *  getSliceElement: ( index ) => the slice as drawn }
 * @return {Object} ECharts option
 */
function build( spec, ctx ) {
	const o = spec.options;
	const formatValue = format.makeValueFormatter( o, ctx.lang );
	const formatPercent = format.makePercentFormatter( ctx.lang );
	const exploded = new Set( explodedIndexes( spec ) );
	const option = common.buildBase( spec, ctx );
	const m = common.margins( o, ctx );
	const plan = pieLabels.arrange( spec, ctx, m, { value: formatValue, percent: formatPercent } );
	if ( ctx.setHeight ) {
		ctx.setHeight( plan.height );
	}

	const hidden = ctx.hidden || [];
	if ( hidden.length ) {
		option.legend.selected = {};
		hidden.forEach( ( name ) => {
			option.legend.selected[ name ] = false;
		} );
	}

	const colors = theme.getPalette( o.colors, ctx.color );
	const getLabel = ( item, i ) => {
		const label = plan.labels.get( item.label );
		if ( !label ) {
			return { label: { show: false }, labelLine: { show: false } };
		}
		if ( label.inside ) {
			return {
				label: { position: 'inside', color: canvas.getReadableColor( colors[ i % colors.length ] ) },
				labelLine: { show: false }
			};
		}
		return {};
	};

	const series = {
		type: 'pie',
		center: plan.center,
		radius: spec.type === 'donut' ? [ plan.inner, plan.radius ] : plan.radius,
		startAngle: toEChartsAngle( o.start ),
		clockwise: o.direction !== 'counterclockwise',
		selectedMode: exploded.size ? 'multiple' : false,
		selectedOffset: o.explodeoffset || 10,
		// pieLabels.js has done that.
		avoidLabelOverlap: false,
		label: {
			show: plan.labels.size > 0,
			formatter: ( p ) => ( plan.labels.get( p.name ) || { text: '' } ).text,
			fontSize: pieLabels.FONT_SIZE,
			lineHeight: pieLabels.LINE_HEIGHT,
			// The lines are already broken to fit.
			overflow: 'none'
		},
		labelLine: { show: plan.labels.size > 0 },
		labelLayout: ( p ) => {
			// Hidden slices are not counted in dataIndex.
			const slice = plan.slices[ p.dataIndex ];
			const label = slice && plan.labels.get( slice.label );
			if ( !label ) {
				return {};
			}
			if ( slice.offset && ctx.getSliceElement ) {
				movePulledLabel( ctx.getSliceElement( p.dataIndex ), slice, label );
			}
			return {
				x: label.x,
				y: label.y,
				align: label.align,
				verticalAlign: 'middle',
				labelLinePoints: label.points,
				hideOverlap: !plan.forced && !label.inside
			};
		},
		data: spec.data.items.map( ( item, i ) => Object.assign( {
			name: item.label,
			value: item.value,
			selected: exploded.has( i )
		}, getLabel( item, i ) ) )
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

	const percents = new Map( plan.slices.map( ( slice ) => [ slice.label, slice.percent ] ) );
	option.tooltip = {
		trigger: 'item',
		triggerOn: 'mousemove|click',
		confine: true,
		formatter: ( p ) => {
			let text = formatValue( p.value );
			if ( o.percent ) {
				// The same rounding as in the labels
				text += ' (' + formatPercent( percents.has( p.name ) ? percents.get( p.name ) : p.percent ) + ')';
			}
			return p.marker + common.escape( p.name ) + ': <b>' + common.escape( text ) + '</b>';
		}
	};
	return option;
}

module.exports = { build, toEChartsAngle, explodedIndexes };
