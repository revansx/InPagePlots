/**
 * What only the browser knows: how wide a text is, and which colour a CSS
 * colour name stands for. Both come from a canvas that is never shown.
 */
'use strict';

let context;

/**
 * @return {CanvasRenderingContext2D|null} Null where there is no canvas
 */
function getContext() {
	if ( context === undefined ) {
		context = window.CanvasRenderingContext2D ?
			document.createElement( 'canvas' ).getContext( '2d' ) : null;
	}
	return context;
}

/**
 * @param {string} text One line
 * @param {number} fontSize In pixels
 * @param {string} fontFamily
 * @return {number} Width in pixels
 */
function textWidth( text, fontSize, fontFamily ) {
	const canvas = getContext();
	if ( !canvas ) {
		return text.length * fontSize * 0.6;
	}
	canvas.font = `${ fontSize }px ${ fontFamily || 'sans-serif' }`;
	return canvas.measureText( text ).width;
}

/**
 * @param {string} color #rgb, #rrggbb or a CSS colour name
 * @return {number[]} Red, green and blue, 0 to 255
 */
function toRgb( color ) {
	let hex = color;
	const canvas = getContext();
	if ( canvas ) {
		canvas.fillStyle = '#000';
		canvas.fillStyle = color;
		hex = canvas.fillStyle;
	}
	if ( /^#[0-9a-f]{3}$/i.test( hex ) ) {
		hex = hex.replace( /[0-9a-f]/gi, '$&$&' );
	}
	const parts = /^#(..)(..)(..)$/.exec( hex );
	return parts ? parts.slice( 1 ).map( ( part ) => parseInt( part, 16 ) ) : [ 0, 0, 0 ];
}

/**
 * Black or white text, whichever contrasts better with the background
 * (WCAG relative luminance).
 *
 * @param {string} background
 * @return {string}
 */
function getReadableColor( background ) {
	const [ r, g, b ] = toRgb( background ).map( ( part ) => {
		const c = part / 255;
		return c <= 0.04045 ? c / 12.92 : Math.pow( ( c + 0.055 ) / 1.055, 2.4 );
	} );
	const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
	return ( luminance + 0.05 ) / 0.05 > 1.05 / ( luminance + 0.05 ) ? '#000' : '#fff';
}

module.exports = { textWidth, getReadableColor };
