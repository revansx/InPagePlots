/**
 * Number formatting for labels, tooltips and axes, in the user's language.
 */
'use strict';

/**
 * @param {string} lang BCP 47 language code
 * @param {Object} options Intl.NumberFormat options
 * @return {Intl.NumberFormat}
 */
function numberFormat( lang, options ) {
	try {
		return new Intl.NumberFormat( lang, options );
	} catch ( e ) {
		return new Intl.NumberFormat( 'en', options );
	}
}

/**
 * Formatter for values: the decimals option, then the unit.
 *
 * @param {Object} options PlotSpec options
 * @param {string} lang
 * @return {Function} ( number|null ) => string
 */
function makeValueFormatter( options, lang ) {
	const decimals = options.decimals;
	const nf = numberFormat( lang, typeof decimals === 'number' ?
		{ minimumFractionDigits: decimals, maximumFractionDigits: decimals } :
		{ maximumFractionDigits: 6 } );
	const unit = options.unit || '';
	return ( value ) => ( value === null || value === undefined || value === '-' ) ?
		'' : nf.format( value ) + unit;
}

/**
 * Formatter for shares, such as pie slices and 100 % stacking.
 *
 * @param {string} lang
 * @return {Function} ( number ) => string, for example "42.5 %"
 */
function makePercentFormatter( lang ) {
	const nf = numberFormat( lang, { style: 'percent', maximumFractionDigits: 1 } );
	return ( percent ) => nf.format( percent / 100 );
}

module.exports = { makeValueFormatter, makePercentFormatter };
