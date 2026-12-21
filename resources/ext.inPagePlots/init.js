/**
 * Finds chart containers in page content, adds the "Show data" buttons, and
 * draws each chart when it is about to scroll into view.
 *
 * Other extensions can add chart types: register the type in PHP through the
 * InPagePlotsChartTypes attribute, and its builder here with
 * require( 'ext.inPagePlots' ).registerBuilder( type, build ).
 */
'use strict';

const echarts = require( '../lib/echarts/echarts.js' );
const registry = require( './registry.js' );
const cartesian = require( './cartesian.js' );
const pie = require( './pie.js' );
const draw = require( './draw.js' );

registry.register( 'bar', cartesian.build );
registry.register( 'line', cartesian.build );
registry.register( 'area', cartesian.build );
registry.register( 'pie', pie.build );
registry.register( 'donut', pie.build );

/**
 * @return {Object}
 */
function environment() {
	const reduced = window.matchMedia &&
		window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
	return {
		lang: mw.config.get( 'wgUserLanguage' ) || 'en',
		reducedMotion: !!reduced,
		fontFamily: window.getComputedStyle ?
			window.getComputedStyle( document.body ).fontFamily :
			undefined
	};
}

/**
 * Add the "Show data" button for a collapsed data table.
 *
 * @param {HTMLElement} wrapper
 */
function addToggle( wrapper ) {
	const data = wrapper.querySelector( '.ext-inpageplots-data' );
	if ( !data || data.getAttribute( 'data-table' ) !== 'collapsed' ) {
		return;
	}
	const id = wrapper.querySelector( '.ext-inpageplots-summary' ).id.replace( 'summary', 'data' );
	data.id = id;
	const button = document.createElement( 'button' );
	button.type = 'button';
	button.className = 'ext-inpageplots-toggle';
	button.setAttribute( 'aria-controls', id );
	button.setAttribute( 'aria-expanded', 'false' );
	button.textContent = mw.msg( 'inpageplots-show-data' );
	button.addEventListener( 'click', () => {
		const shown = data.classList.toggle( 'ext-inpageplots-data--shown' );
		button.setAttribute( 'aria-expanded', String( shown ) );
		button.textContent = mw.msg( shown ? 'inpageplots-hide-data' : 'inpageplots-show-data' );
	} );
	data.parentNode.insertBefore( button, data );
}

/**
 * Draw the chart once its client-side modules are loaded.
 *
 * @param {HTMLElement} el
 */
function drawWhenReady( el ) {
	let modules = [];
	try {
		modules = JSON.parse( el.getAttribute( 'data-inpageplots-modules' ) || '[]' );
	} catch ( e ) {}
	mw.loader.using( modules ).then( () => draw.drawChart( el, echarts, environment() ) );
}

let observer = null;
if ( window.IntersectionObserver ) {
	observer = new IntersectionObserver( ( entries ) => {
		entries.forEach( ( entry ) => {
			if ( entry.isIntersecting ) {
				observer.unobserve( entry.target );
				drawWhenReady( entry.target );
			}
		} );
	}, { rootMargin: '300px 0px' } );
}

/**
 * @param {jQuery} $content
 */
function setup( $content ) {
	$content.find( '.ext-inpageplots' ).each( ( i, wrapper ) => {
		if ( wrapper.hasAttribute( 'data-inpageplots-ready' ) ) {
			return;
		}
		wrapper.setAttribute( 'data-inpageplots-ready', '' );
		addToggle( wrapper );
		const el = wrapper.querySelector( '.ext-inpageplots-chart' );
		if ( !el ) {
			return;
		}
		if ( observer ) {
			observer.observe( el );
		} else {
			drawWhenReady( el );
		}
	} );
}

mw.hook( 'wikipage.content' ).add( setup );

module.exports = {
	/**
	 * Register the client-side builder of a chart type.
	 *
	 * @param {string} type
	 * @param {Function} build ( spec, ctx ) => ECharts option object
	 */
	registerBuilder: registry.register
};
