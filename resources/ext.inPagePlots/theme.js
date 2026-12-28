/**
 * Chart colours for dark pages. A chart has no background of its own, so its
 * text and lines follow the text colour of the page around it. That works in
 * any skin, without knowing how the skin switches to its dark mode.
 */
'use strict';

/**
 * @param {string} color As getComputedStyle() gives it
 * @return {number[]|null} Red, green and blue, 0 to 255
 */
function parseColor( color ) {
	const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec( color || '' );
	if ( rgb ) {
		return rgb.slice( 1, 4 ).map( Number );
	}
	const srgb = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec( color || '' );
	return srgb ? srgb.slice( 1, 4 ).map( ( part ) => Math.round( part * 255 ) ) : null;
}

/**
 * @param {string} color
 * @return {boolean} Light text, which means a dark page
 */
function isLight( color ) {
	const rgb = parseColor( color );
	return !!rgb && 0.299 * rgb[ 0 ] + 0.587 * rgb[ 1 ] + 0.114 * rgb[ 2 ] > 140;
}

/**
 * @param {string} color Text colour of the page; dark or empty for the normal look
 * @return {Object} ECharts theme
 */
function getTheme( color ) {
	if ( !isLight( color ) ) {
		// ECharts' own grey for subtitles is too faint to read easily.
		return { darkMode: false, title: { subtextStyle: { color: '#54555a' } } };
	}
	const rgb = parseColor( color );
	const shade = ( opacity ) => `rgba(${ rgb.join( ',' ) },${ opacity })`;
	const text = shade( 1 );
	const soft = shade( 0.8 );
	const axis = {
		nameTextStyle: { color: soft },
		axisLabel: { color: soft },
		axisLine: { lineStyle: { color: shade( 0.5 ) } },
		axisTick: { lineStyle: { color: shade( 0.5 ) } },
		splitLine: { lineStyle: { color: shade( 0.18 ) } }
	};
	return {
		darkMode: true,
		textStyle: { color: text },
		title: { textStyle: { color: text }, subtextStyle: { color: soft } },
		legend: {
			textStyle: { color: soft },
			inactiveColor: shade( 0.35 ),
			pageTextStyle: { color: soft },
			pageIconColor: soft,
			pageIconInactiveColor: shade( 0.35 )
		},
		tooltip: {
			backgroundColor: '#23262f',
			borderColor: shade( 0.4 ),
			textStyle: { color: text }
		},
		axisPointer: { lineStyle: { color: shade( 0.5 ) } },
		categoryAxis: axis,
		valueAxis: axis,
		pie: { label: { color: soft } }
	};
}

/** Text of a dark chart on a light page */
const LIGHT_TEXT = 'rgb(234,236,240)';

/** Shown on dark pages in place of black */
const LIGHT_GREY = '#c9ccd3';

/**
 * Black bars, lines and slices would vanish on a dark page.
 *
 * @param {string[]} colors
 * @param {string} color Text colour of the page, as for getTheme()
 * @return {string[]}
 */
function getPalette( colors, color ) {
	if ( !Array.isArray( colors ) || !isLight( color ) ) {
		return colors;
	}
	// Black and nearly black: no part above #33. Dark blues and reds keep their colour.
	return colors.map( ( item ) => /^(black|#[0-3]{3}|#([0-2][0-9a-f]|3[0-3]){3})$/i.test( item ) ?
		LIGHT_GREY : item );
}

module.exports = { LIGHT_TEXT, isLight, getTheme, getPalette };
