/**
 * Screenshots each chart on the "InPagePlots image examples" wiki page and
 * saves it under the file name used on Extension:InPagePlots.
 *
 * Usage (see README.md):
 *   IPP_WIKI_URL=https://wiki.example/w IPP_INSECURE_TLS=1 node make-images.mjs <output folder>
 */
// eslint-disable-next-line n/no-missing-import
import { chromium } from 'playwright';
import path from 'node:path';

// One name per chart, in the order the charts appear on the examples page.
// Each becomes "File:InPagePlots <name> chart example.png".
const NAMES = [ 'bar', 'horizontal stacked bar', 'line', 'stacked area', 'bar and line', 'pie', 'donut' ];

const WIKI = ( process.env.IPP_WIKI_URL || '' ).replace( /\/$/, '' );
if ( !WIKI ) {
	console.error( 'Set IPP_WIKI_URL to the wiki, for example https://wiki.example/w' );
	process.exit( 1 );
}
const OUT = process.argv[ 2 ];
if ( !OUT ) {
	console.error( 'Give the folder to save the images in, for example mediawiki.org-extension-page/images' );
	process.exit( 1 );
}

const browser = await chromium.launch();
// 1280 px keeps each chart wider than the 600 px narrow layout; 2x keeps text sharp.
const page = await browser.newPage( {
	ignoreHTTPSErrors: process.env.IPP_INSECURE_TLS === '1',
	viewport: { width: 1280, height: 900 },
	deviceScaleFactor: 2
} );
// A light skin: the images are shown on white pages.
await page.goto( `${ WIKI }/index.php?title=InPagePlots_image_examples&useskin=chameleon` );
const charts = page.locator( '.ext-inpageplots-chart' );
const count = await charts.count();
if ( count !== NAMES.length ) {
	console.error( `The page has ${ count } charts, but NAMES lists ${ NAMES.length }.` );
	process.exit( 1 );
}
for ( let i = 0; i < NAMES.length; i++ ) {
	const chart = charts.nth( i );
	await chart.scrollIntoViewIfNeeded();
	await page.waitForFunction( ( el ) => el.querySelector( 'svg' ), await chart.elementHandle() );
	// Let ECharts finish its entry animation.
	await page.waitForTimeout( 1500 );
	const file = path.join( OUT, `InPagePlots ${ NAMES[ i ] } chart example.png` );
	await chart.screenshot( { path: file } );
	console.log( file );
}
await browser.close();
