'use strict';

/*
 * Browser globals for the node-based QUnit tests: a jsdom window and a small
 * stand-in for mw.
 */
const { JSDOM } = require( 'jsdom' );

const dom = new JSDOM( '<!DOCTYPE html><html><body></body></html>', {
	url: 'https://wiki.example/wiki/Main_Page'
} );

global.window = dom.window;
global.document = dom.window.document;

global.mw = {
	msg: ( key ) => key,
	html: {
		escape: ( s ) => s.replace( /['"<>&]/g, ( c ) => ( {
			'\'': '&#039;', '"': '&quot;', '<': '&lt;', '>': '&gt;', '&': '&amp;'
		} )[ c ] )
	},
	log: { error: () => {} },
	config: { get: () => 'en' }
};
