/**
 * Draws one chart container: reads its PlotSpec, checks the version, builds
 * the option with the chart type's builder, and keeps the chart sized to
 * its container.
 */
'use strict';

const common = require( './common.js' );
const registry = require( './registry.js' );
const theme = require( './theme.js' );

/** Highest PlotSpec version this code can draw */
const SUPPORTED_VERSION = 1;

/**
 * @param {HTMLElement} el Chart container
 * @return {Object|null}
 */
function readSpec( el ) {
	try {
		return JSON.parse( el.getAttribute( 'data-inpageplots' ) );
	} catch ( e ) {
		return null;
	}
}

/**
 * Replace the chart with a message and show the data table instead.
 *
 * @param {HTMLElement} el Chart container
 * @param {string} messageKey
 */
function showFallback( el, messageKey ) {
	const wrapper = el.closest( '.ext-inpageplots' );
	const message = document.createElement( 'p' );
	message.className = 'ext-inpageplots-message';
	// Messages used here: inpageplots-draw-failed, inpageplots-newer-version
	message.textContent = mw.msg( messageKey );
	el.style.display = 'none';
	el.parentNode.insertBefore( message, el );
	if ( wrapper ) {
		wrapper.classList.add( 'ext-inpageplots--fallback' );
	}
}

/**
 * Pie slices named in explode stay pulled out: clicking a slice must not
 * change which slices are out.
 *
 * @param {Object} chart ECharts instance
 * @param {number[]} indexes
 */
function lockSelection( chart, indexes ) {
	let restoring = false;
	chart.on( 'selectchanged', () => {
		if ( restoring ) {
			return;
		}
		restoring = true;
		const all = chart.getOption().series[ 0 ].data.map( ( item, i ) => i );
		chart.dispatchAction( { type: 'unselect', seriesIndex: 0, dataIndex: all } );
		if ( indexes.length ) {
			chart.dispatchAction( { type: 'select', seriesIndex: 0, dataIndex: indexes } );
		}
		restoring = false;
	} );
}

/** The charts on the page: { el, mode, chart, color, colors } */
const drawn = new Set();

/**
 * Find the chart's text colour from its mode and the page around it. A chart
 * whose mode differs from the page gets a background of its own.
 *
 * @param {HTMLElement} el Chart container
 * @param {string} mode auto, light or dark
 * @param {boolean} forPrint Paper is white, whatever the screen shows
 * @return {string} A light text colour for the dark look, or '' for the normal look
 */
function applyMode( el, mode, forPrint ) {
	const pageColor = window.getComputedStyle( el.parentNode ).color;
	const isPageDark = theme.isLight( pageColor );
	const isDark = mode === 'dark' || ( mode !== 'light' && isPageDark );
	el.classList.toggle( 'ext-inpageplots-chart--on-light', !isDark && isPageDark );
	el.classList.toggle( 'ext-inpageplots-chart--on-dark', isDark && !isPageDark );
	if ( forPrint || !isDark ) {
		return '';
	}
	return isPageDark ? pageColor : theme.LIGHT_TEXT;
}

/**
 * ECharts starts afresh with a new theme, so what the reader hid with the
 * legend is hidden again.
 *
 * @param {Object} item One of the drawn charts
 * @param {string} color
 */
function setColors( item, color ) {
	const { chart, colors } = item;
	const legend = ( chart.getOption().legend || [] )[ 0 ] || {};
	const selected = legend.selected || {};
	chart.setTheme( theme.getTheme( color ) );
	if ( colors ) {
		chart.setOption( { color: theme.getPalette( colors, color ) } );
	}
	Object.keys( selected ).filter( ( name ) => !selected[ name ] ).forEach( ( name ) => {
		chart.dispatchAction( { type: 'legendUnSelect', name } );
	} );
	// Now, not at the next frame: printing does not wait.
	chart.getZr().flush();
}

/**
 * Give every chart the colours that fit the page as it is now, or paper.
 *
 * @param {boolean} [forPrint]
 */
function updateColors( forPrint = false ) {
	drawn.forEach( ( item ) => {
		if ( !item.el.isConnected ) {
			drawn.delete( item );
			return;
		}
		const color = applyMode( item.el, item.mode, forPrint );
		if ( color !== item.color ) {
			item.color = color;
			setColors( item, color );
		}
	} );
}

/**
 * @param {HTMLElement} el Chart container
 * @param {Object} echarts The ECharts library
 * @param {Object} env { lang, reducedMotion, fontFamily, forPrint }
 * @return {Object|null} ECharts instance, or null if not drawn
 */
function drawChart( el, echarts, env ) {
	const spec = readSpec( el );
	if ( !spec || typeof spec.version !== 'number' ) {
		showFallback( el, 'inpageplots-draw-failed' );
		return null;
	}
	if ( spec.version > SUPPORTED_VERSION ) {
		showFallback( el, 'inpageplots-newer-version' );
		return null;
	}
	const build = registry.get( spec.type );
	if ( !build ) {
		showFallback( el, 'inpageplots-draw-failed' );
		return null;
	}

	const mode = spec.options.mode;
	const item = { el, mode, color: applyMode( el, mode, env.forPrint ), colors: null };
	let chart;
	let narrow = null;
	let width = 0;
	const update = () => {
		const newWidth = el.clientWidth;
		const isNarrow = common.isNarrow( newWidth );
		if ( isNarrow !== narrow || ( spec.data.layout === 'labelvalue' && newWidth !== width ) ) {
			narrow = isNarrow;
			const option = build( spec, {
				narrow,
				width: newWidth,
				height: el.clientHeight,
				lang: env.lang,
				reducedMotion: env.reducedMotion,
				fontFamily: env.fontFamily
			} );
			if ( option.color ) {
				item.colors = option.color;
				option.color = theme.getPalette( option.color, item.color );
			}
			chart.setOption( option, true );
		}
		width = newWidth;
		chart.resize();
	};
	try {
		chart = echarts.init( el, theme.getTheme( item.color ), { renderer: 'svg' } );
		update();
	} catch ( e ) {
		mw.log.error( e );
		if ( chart ) {
			chart.dispose();
		}
		showFallback( el, 'inpageplots-draw-failed' );
		return null;
	}

	item.chart = chart;
	drawn.add( item );

	if ( spec.options.explode !== undefined ) {
		lockSelection( chart, require( './pie.js' ).explodedIndexes( spec ) );
	}
	if ( window.ResizeObserver ) {
		let pending = false;
		new ResizeObserver( () => {
			if ( pending ) {
				return;
			}
			pending = true;
			requestAnimationFrame( () => {
				pending = false;
				update();
			} );
		} ).observe( el );
	}
	return chart;
}

module.exports = { drawChart, updateColors, readSpec, SUPPORTED_VERSION };
