'use strict';

const draw = require( '../../resources/ext.inPagePlots/draw.js' );
const registry = require( '../../resources/ext.inPagePlots/registry.js' );

function container( spec ) {
	const wrapper = document.createElement( 'div' );
	wrapper.className = 'ext-inpageplots';
	const el = document.createElement( 'div' );
	el.className = 'ext-inpageplots-chart';
	el.setAttribute( 'data-inpageplots', typeof spec === 'string' ? spec : JSON.stringify( spec ) );
	wrapper.appendChild( el );
	document.body.appendChild( wrapper );
	return el;
}

function fakeECharts( calls ) {
	return {
		init: () => ( {
			setOption: ( option ) => calls.push( option ),
			setTheme: ( theme ) => calls.push( { theme } ),
			getOption: () => ( {} ),
			getZr: () => ( { flush: () => {} } ),
			resize: () => {},
			on: () => {},
			dispose: () => {}
		} )
	};
}

const ENV = { lang: 'en', reducedMotion: true };

QUnit.module( 'draw' );

QUnit.test( 'draws a supported version with the registered builder', ( assert ) => {
	const calls = [];
	registry.register( 'test', ( spec ) => ( { built: spec.type } ) );
	const chart = draw.drawChart( container( { version: 1, type: 'test', options: {}, data: {} } ), fakeECharts( calls ), ENV );
	assert.true( !!chart );
	assert.deepEqual( calls, [ { built: 'test' } ] );
} );

QUnit.test( 'newer version shows the reload message and the data', ( assert ) => {
	const el = container( { version: draw.SUPPORTED_VERSION + 1, type: 'bar', options: {}, data: {} } );
	assert.strictEqual( draw.drawChart( el, fakeECharts( [] ), ENV ), null );
	assert.strictEqual( el.previousSibling.textContent, 'inpageplots-newer-version' );
	assert.true( el.parentNode.classList.contains( 'ext-inpageplots--fallback' ) );
	assert.strictEqual( el.style.display, 'none' );
} );

QUnit.test( 'unknown type or bad JSON falls back', ( assert ) => {
	const unknown = container( { version: 1, type: 'nope', options: {}, data: {} } );
	assert.strictEqual( draw.drawChart( unknown, fakeECharts( [] ), ENV ), null );
	assert.strictEqual( unknown.previousSibling.textContent, 'inpageplots-draw-failed' );
	const broken = container( '{not json' );
	assert.strictEqual( draw.drawChart( broken, fakeECharts( [] ), ENV ), null );
} );

QUnit.test( 'builder errors fall back', ( assert ) => {
	registry.register( 'throws', () => {
		throw new Error( 'boom' );
	} );
	const el = container( { version: 1, type: 'throws', options: {}, data: {} } );
	assert.strictEqual( draw.drawChart( el, fakeECharts( [] ), ENV ), null );
	assert.strictEqual( el.previousSibling.textContent, 'inpageplots-draw-failed' );
} );
