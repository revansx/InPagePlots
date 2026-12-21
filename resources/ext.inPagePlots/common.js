/**
 * Parts of the ECharts option shared by all chart types: colours, title,
 * legend, spacing and escaping.
 */
'use strict';

/** Below this chart width, in pixels, the narrow layout applies */
const NARROW_WIDTH = 600;

/**
 * Escape text for the HTML that tooltips are built from.
 *
 * @param {*} text
 * @return {string}
 */
function escape( text ) {
	return mw.html.escape( String( text ) );
}

/**
 * @param {number} width
 * @return {boolean}
 */
function isNarrow( width ) {
	return width < NARROW_WIDTH;
}

/**
 * @param {Object} options
 * @return {boolean}
 */
function hasTitle( options ) {
	return !!( options.title || options.subtitle );
}

/**
 * Where the legend goes: the legend option, except that narrow charts put
 * a side legend at the bottom.
 *
 * @param {Object} options
 * @param {Object} ctx
 * @return {string} top, bottom, left, right or none
 */
function legendPosition( options, ctx ) {
	const position = options.legend || 'bottom';
	if ( ctx.narrow && ( position === 'left' || position === 'right' ) ) {
		return 'bottom';
	}
	return position;
}

/**
 * Height taken by the title block, in pixels.
 *
 * @param {Object} options
 * @param {Object} ctx
 * @return {number}
 */
function titleHeight( options, ctx ) {
	if ( !hasTitle( options ) ) {
		return 0;
	}
	const line = ctx.narrow ? 20 : 24;
	return ( options.title ? line : 0 ) + ( options.subtitle ? line - 4 : 0 ) + 8;
}

/**
 * @param {Object} options
 * @param {Object} ctx
 * @return {Object|undefined}
 */
function buildTitle( options, ctx ) {
	if ( !hasTitle( options ) ) {
		return undefined;
	}
	return {
		text: options.title || '',
		subtext: options.subtitle || '',
		left: 'center',
		top: 0,
		itemGap: 4,
		textStyle: { fontSize: ctx.narrow ? 14 : 16, fontWeight: 'bold' },
		subtextStyle: { fontSize: ctx.narrow ? 11 : 13 }
	};
}

/**
 * @param {Object} options
 * @param {Object} ctx
 * @return {Object}
 */
function buildLegend( options, ctx ) {
	const position = legendPosition( options, ctx );
	if ( position === 'none' ) {
		return { show: false };
	}
	const legend = {
		show: true,
		type: 'scroll',
		textStyle: { fontSize: ctx.narrow ? 11 : 12 }
	};
	if ( position === 'left' || position === 'right' ) {
		legend.orient = 'vertical';
		legend[ position ] = 0;
		legend.top = 'middle';
	} else if ( position === 'top' ) {
		legend.orient = 'horizontal';
		legend.top = titleHeight( options, ctx );
	} else {
		legend.orient = 'horizontal';
		legend.bottom = 0;
	}
	return legend;
}

/**
 * Space around the plot area, so the title and legend do not overlap it.
 *
 * @param {Object} options
 * @param {Object} ctx
 * @return {{top: number, right: number, bottom: number, left: number}}
 */
function margins( options, ctx ) {
	const position = legendPosition( options, ctx );
	const side = ctx.narrow ? 0 : 150;
	return {
		top: titleHeight( options, ctx ) + ( position === 'top' ? 32 : 0 ) + 12,
		bottom: position === 'bottom' ? 36 : 8,
		left: position === 'left' ? side : 8,
		right: position === 'right' ? side : 8
	};
}

/**
 * Options every chart starts from.
 *
 * @param {Object} spec
 * @param {Object} ctx
 * @return {Object}
 */
function buildBase( spec, ctx ) {
	return {
		color: spec.options.colors,
		animation: !ctx.reducedMotion,
		aria: { enabled: false },
		title: buildTitle( spec.options, ctx ),
		legend: buildLegend( spec.options, ctx ),
		textStyle: { fontFamily: ctx.fontFamily || 'sans-serif' }
	};
}

module.exports = {
	NARROW_WIDTH,
	escape,
	isNarrow,
	legendPosition,
	margins,
	buildBase
};
