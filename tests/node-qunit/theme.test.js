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
