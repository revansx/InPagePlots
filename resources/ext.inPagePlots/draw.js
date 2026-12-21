/**
 * Draws one chart container: reads its PlotSpec, checks the version, builds
 * the option with the chart type's builder, and keeps the chart sized to
 * its container.
 */
'use strict';

const common = require( './common.js' );
const registry = require( './registry.js' );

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

/**
 * @param {HTMLElement} el Chart container
 * @param {Object} echarts The ECharts library
 * @param {Object} env { lang, reducedMotion, fontFamily }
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

	let chart;
	let narrow = null;
	let width = 0;
	const update = () => {
		const newWidth = el.clientWidth;
		const isNarrow = common.isNarrow( newWidth );
		if ( isNarrow !== narrow || ( spec.data.layout === 'labelvalue' && newWidth !== width ) ) {
			narrow = isNarrow;
			chart.setOption( build( spec, {
				narrow,
				width: newWidth,
				height: el.clientHeight,
				lang: env.lang,
				reducedMotion: env.reducedMotion,
				fontFamily: env.fontFamily
			} ), true );
		}
		width = newWidth;
		chart.resize();
	};
	try {
		chart = echarts.init( el, null, { renderer: 'svg' } );
		update();
	} catch ( e ) {
		mw.log.error( e );
		if ( chart ) {
			chart.dispose();
		}
		showFallback( el, 'inpageplots-draw-failed' );
		return null;
	}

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

module.exports = { drawChart, readSpec, SUPPORTED_VERSION };
