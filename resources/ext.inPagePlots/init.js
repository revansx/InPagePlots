/**
 * Finds chart containers in page content, adds the "Show data" buttons, and
 * draws each chart when it is about to scroll into view, or when the page is
 * printed.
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
 * @param {HTMLElement} el
 * @return {string[]} The client-side modules that the chart's type needs
 */
function getModules( el ) {
	try {
		return JSON.parse( el.getAttribute( 'data-inpageplots-modules' ) || '[]' );
	} catch ( e ) {
		return [];
	}
}

const CHART_SVG = '.ext-inpageplots-chart > div > svg';

/** Charts that are not drawn yet */
const waiting = new Set();

/**
 * @param {HTMLElement} el
 * @param {Object} env
 */
function drawOnce( el, env ) {
	if ( waiting.delete( el ) ) {
		draw.drawChart( el, echarts, env );
	}
}

/**
 * Draw the chart once its client-side modules are loaded.
 *
 * @param {HTMLElement} el
 */
function drawWhenReady( el ) {
	mw.loader.using( getModules( el ) ).then( () => drawOnce( el, environment() ) );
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
 * Draw the charts nobody has scrolled to, which would otherwise print blank.
 * The browser prints as soon as this returns, so nothing here may wait: a chart
 * is drawn without its opening animation, and only if its modules are loaded.
 */
window.addEventListener( 'beforeprint', () => {
	const env = Object.assign( environment(), { reducedMotion: true, forPrint: true } );
	waiting.forEach( ( el ) => {
		if ( el.isConnected && getModules( el ).every( ( name ) => mw.loader.getState( name ) === 'ready' ) ) {
			if ( observer ) {
				observer.unobserve( el );
			}
			drawOnce( el, env );
		}
	} );
	draw.updateColors( true );
	// With a viewBox, the print styles can scale the drawing to the width of the paper.
	Array.from( document.querySelectorAll( CHART_SVG ) ).forEach( ( svg ) => {
		svg.setAttribute( 'viewBox', `0 0 ${ svg.getAttribute( 'width' ) } ${ svg.getAttribute( 'height' ) }` );
	} );
} );

window.addEventListener( 'afterprint', () => {
	Array.from( document.querySelectorAll( CHART_SVG ) ).forEach( ( svg ) => svg.removeAttribute( 'viewBox' ) );
	draw.updateColors();
} );

/* Skins switch modes with a class or attribute at the top of the page, or with the computer. */
let isChecking = false;
function checkColors() {
	if ( !isChecking ) {
		isChecking = true;
		requestAnimationFrame( () => {
			isChecking = false;
			draw.updateColors();
		} );
	}
}
if ( window.MutationObserver ) {
	const switches = new MutationObserver( ( changes ) => {
		// Skins also keep sizes in the style attribute, and change those while scrolling.
		if ( changes.some( ( change ) => change.attributeName !== 'style' ) ) {
			checkColors();
		}
	} );
	switches.observe( document.documentElement, { attributes: true } );
	switches.observe( document.body, { attributes: true } );
}
if ( window.matchMedia ) {
	const computer = window.matchMedia( '(prefers-color-scheme: dark)' );
	if ( computer.addEventListener ) {
		computer.addEventListener( 'change', checkColors );
	}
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
		waiting.add( el );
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
