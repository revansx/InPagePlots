'use strict';

const theme = require( '../../resources/ext.inPagePlots/theme.js' );
const draw = require( '../../resources/ext.inPagePlots/draw.js' );
const registry = require( '../../resources/ext.inPagePlots/registry.js' );

QUnit.module( 'theme' );

QUnit.test( 'light text means a dark page', ( assert ) => {
	assert.true( theme.isLight( 'rgb(245, 247, 255)' ) );
	assert.true( theme.isLight( 'rgba(234, 236, 240, 0.9)' ) );
	assert.true( theme.isLight( 'color(srgb 0.9 0.9 0.9)' ) );
	assert.false( theme.isLight( 'rgb(32, 33, 34)' ) );
	assert.false( theme.isLight( 'color(srgb 0.1 0.1 0.1)' ) );
	assert.false( theme.isLight( 'something new' ) );
	assert.false( theme.isLight( '' ) );
} );

QUnit.test( 'dark text keeps the normal look', ( assert ) => {
	const result = theme.getTheme( 'rgb(0, 0, 0)' );
	assert.false( result.darkMode );
	assert.strictEqual( result.legend, undefined );
} );

QUnit.test( 'light text colours title, legend and axes', ( assert ) => {
	const result = theme.getTheme( 'rgb(245, 247, 255)' );
	assert.true( result.darkMode );
	assert.strictEqual( result.title.textStyle.color, 'rgba(245,247,255,1)' );
	assert.strictEqual( result.valueAxis.axisLabel.color, 'rgba(245,247,255,0.8)' );
	assert.strictEqual( result.color, undefined, 'series keep the colours the editor chose' );
} );

QUnit.test( 'black turns light grey on a dark page only', ( assert ) => {
	const colors = [ '#0072B2', '#000000', '#000', 'black', '#1a1A1a', '#000080', '#333333', '#343434' ];
	const grey = '#c9ccd3';
	assert.deepEqual( theme.getPalette( colors, 'rgb(245, 247, 255)' ),
		[ '#0072B2', grey, grey, grey, grey, '#000080', grey, '#343434' ] );
	assert.deepEqual( theme.getPalette( colors, '' ), colors );
	assert.strictEqual( theme.getPalette( undefined, 'rgb(245, 247, 255)' ), undefined );
} );

QUnit.test( 'a drawn chart follows the page, and prints for white paper', ( assert ) => {
	const themes = [];
	const actions = [];
	const wrapper = document.createElement( 'div' );
	wrapper.innerHTML = '<div></div>';
	wrapper.style.color = 'rgb(245, 247, 255)';
	document.body.appendChild( wrapper );
	wrapper.firstChild.setAttribute( 'data-inpageplots', '{"version":1,"type":"themed","options":{},"data":{}}' );
	registry.register( 'themed', () => ( {} ) );
	draw.drawChart( wrapper.firstChild, {
		init: ( el, first ) => {
			themes.push( first );
			return {
				setOption: () => {},
				resize: () => {},
				getOption: () => ( { legend: [ { selected: { A: true, B: false } } ] } ),
				dispatchAction: ( action ) => actions.push( action ),
				setTheme: ( next ) => themes.push( next ),
				getZr: () => ( { flush: () => {} } )
			};
		}
	}, { lang: 'en' } );
	draw.updateColors();
	assert.deepEqual( themes.map( ( t ) => t.darkMode ), [ true ], 'nothing changed, nothing redrawn' );
	draw.updateColors( true );
	assert.deepEqual( actions, [ { type: 'legendUnSelect', name: 'B' } ], 'hidden series stay hidden' );
	draw.updateColors();
	wrapper.style.color = 'rgb(0, 0, 0)';
	draw.updateColors();
	assert.deepEqual( themes.map( ( t ) => t.darkMode ), [ true, false, true, false ] );
} );

QUnit.test( 'mode decides the look, and adds a background where it differs from the page', ( assert ) => {
	const wrapper = document.createElement( 'div' );
	document.body.appendChild( wrapper );
	registry.register( 'moded', () => ( {} ) );
	const look = ( mode, pageText, forPrint ) => {
		wrapper.style.color = pageText;
		wrapper.innerHTML = '<div></div>';
		const el = wrapper.firstChild;
		el.setAttribute( 'data-inpageplots', JSON.stringify( { version: 1, type: 'moded', options: { mode }, data: {} } ) );
		let dark;
		draw.drawChart( el, {
			init: ( e, first ) => {
				dark = first.darkMode;
				return { setOption: () => {}, resize: () => {} };
			}
		}, { lang: 'en', forPrint } );
		return ( dark ? 'dark' : 'light' ) + el.className.replace( 'ext-inpageplots-chart--', ' ' );
	};
	const onLight = 'rgb(32, 33, 34)';
	const onDark = 'rgb(245, 247, 255)';
	assert.strictEqual( look( 'auto', onLight ), 'light' );
	assert.strictEqual( look( 'auto', onDark ), 'dark' );
	assert.strictEqual( look( undefined, onDark ), 'dark', 'pages cached before the attribute existed' );
	assert.strictEqual( look( 'light', onLight ), 'light' );
	assert.strictEqual( look( 'light', onDark ), 'light on-light' );
	assert.strictEqual( look( 'dark', onDark ), 'dark' );
	assert.strictEqual( look( 'dark', onLight ), 'dark on-dark' );
	assert.strictEqual( look( 'dark', onLight, true ), 'light on-dark', 'paper; the print styles drop the background' );
} );
