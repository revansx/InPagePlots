/**
 * Browser walkthrough of InPagePlots against a running wiki, in headless
 * Chromium. Read-only: it saves nothing. See README.md in this directory for
 * the test pages it expects.
 *
 * Environment:
 *   IPP_WIKI_URL       Script path of the wiki, e.g. https://wiki.example/w (required)
 *   IPP_OUTPUT         Folder for screenshots and results.json (default: e2e-output)
 *   IPP_INSECURE_TLS   "1" to accept a self-signed certificate
 *   IPP_PARTS          Only these parts, separated by commas (default: all): desktop,
 *                      mobile, slices, nojs, version, escaping, fifty
 */
// Installed next to this script by the person running it, not a package.json dependency.
// eslint-disable-next-line n/no-missing-import
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = ( process.env.IPP_WIKI_URL || '' ).replace( /\/$/, '' );
const OUT = path.resolve( process.env.IPP_OUTPUT || 'e2e-output' );
const INSECURE = process.env.IPP_INSECURE_TLS === '1';
const PARTS = ( process.env.IPP_PARTS || '' ).split( ',' ).filter( Boolean );
const runs = ( part ) => !PARTS.length || PARTS.includes( part );

if ( !BASE ) {
	console.error( 'Set IPP_WIKI_URL.' );
	process.exit( 2 );
}
fs.mkdirSync( OUT, { recursive: true } );

const DEMO = 'InPagePlots_demo';
const SLICES = 'InPagePlots_slice_labels';
const ESCAPING = 'InPagePlots_escaping_test';
const FIFTY = 'InPagePlots_fifty_charts';
/** Charts on the demo page, in order */
const CHART = {
	smwBar: 0, smwDonut: 1, tickets: 2, storage: 3, production: 4,
	issues: 5, horizontalStacked: 6, smoothLine: 7, pie: 8, horizontalY2: 9
};
const DEMO_CHARTS = 10;

const results = [];
function check( name, ok, detail ) {
	results.push( { name, ok: !!ok, detail: detail === undefined ? '' : String( detail ) } );
	console.log( `${ ok ? 'PASS' : 'FAIL' }  ${ name }${ detail !== undefined ? '  (' + detail + ')' : '' }` );
}

const url = ( title, query = '' ) => `${ BASE }/index.php?title=${ title }${ query ? '&' + query : '' }`;

/**
 * Collect console errors, page errors and the hosts of all requests.
 *
 * @param {Object} page
 * @return {Object}
 */
function watch( page ) {
	const log = { errors: [], hosts: new Set(), dialogs: 0 };
	page.on( 'console', ( m ) => {
		if ( m.type() === 'error' ) {
			log.errors.push( m.text() );
		}
	} );
	page.on( 'pageerror', ( e ) => log.errors.push( String( e ) ) );
	page.on( 'request', ( r ) => log.hosts.add( new URL( r.url() ).host ) );
	page.on( 'dialog', ( d ) => {
		log.dialogs++;
		d.dismiss();
	} );
	return log;
}

/** In the page: the ECharts instance of chart i, if drawn */
const STATE = `( i ) => {
	const el = document.querySelectorAll( '.ext-inpageplots-chart' )[ i ];
	const lib = mw.loader.moduleRegistry[ 'ext.inPagePlots' ].packageExports[ 'lib/echarts/echarts.js' ];
	return { el, chart: lib.getInstanceByDom( el ) };
}`;

async function chartState( page, i, fn ) {
	return page.evaluate( `( ${ fn } )( ( ${ STATE } )( ${ i } ) )` );
}

async function drawnCount( page ) {
	return page.$$eval( '.ext-inpageplots-chart', ( els ) => els.filter( ( el ) => el.querySelector( 'svg' ) ).length );
}

async function scrollAll( page ) {
	const n = await page.$$eval( '.ext-inpageplots-chart', ( els ) => els.length );
	for ( let i = 0; i < n; i++ ) {
		await page.$$eval( '.ext-inpageplots-chart', ( els, j ) => els[ j ].scrollIntoView(), i );
		await page.waitForFunction(
			( j ) => document.querySelectorAll( '.ext-inpageplots-chart' )[ j ].querySelector( 'svg' ),
			i, { timeout: 5000 } ).catch( () => {} );
	}
	return n;
}

async function waitForModule( page ) {
	await page.waitForFunction( () => window.mw && mw.loader.getState( 'ext.inPagePlots' ) === 'ready', null,
		{ timeout: 15000 } );
}

const browser = await chromium.launch();
const wikiHost = new URL( BASE ).host;

// ---------------------------------------------------------------- Desktop
for ( const skin of runs( 'desktop' ) ? [ 'chameleon', 'vector-2022' ] : [] ) {
	const context = await browser.newContext( { viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: INSECURE } );
	const page = await context.newPage();
	const log = watch( page );
	await page.goto( url( DEMO, 'useskin=' + skin ), { waitUntil: 'load' } );
	await waitForModule( page );
	await page.waitForTimeout( 500 );
	const early = await drawnCount( page );
	check( `${ skin }: charts below the fold are not drawn on load`, early > 0 && early < DEMO_CHARTS,
		`${ early } of ${ DEMO_CHARTS } drawn` );

	// In a tab of its own: printing draws every chart
	const paper = await context.newPage();
	await paper.goto( url( DEMO, 'useskin=' + skin ), { waitUntil: 'load' } );
	await waitForModule( paper );
	await paper.waitForTimeout( 500 );
	const unprinted = await drawnCount( paper );
	await paper.pdf( { path: path.join( OUT, `print-unscrolled-${ skin }.pdf` ) } );
	check( `${ skin }: printing draws the charts nobody scrolled to`,
		unprinted < DEMO_CHARTS && await drawnCount( paper ) === DEMO_CHARTS, `${ unprinted } drawn before` );
	await paper.close();

	await scrollAll( page );
	check( `${ skin }: every chart draws when scrolled into view`, await drawnCount( page ) === DEMO_CHARTS );

	const aria = await page.$$eval( '.ext-inpageplots-chart', ( els ) => els.every( ( el ) => el.getAttribute( 'role' ) === 'img' &&
		el.getAttribute( 'aria-label' ) &&
		( document.getElementById( el.getAttribute( 'aria-describedby' ) ) || {} ).textContent ) );
	check( `${ skin }: each chart has role=img, a name and a description`, aria );
	const descriptions = await page.$$eval( '.ext-inpageplots-chart', ( els ) => els.map( ( el ) => {
		const id = el.getAttribute( 'aria-describedby' );
		return document.querySelectorAll( `[id="${ id }"]` ).length === 1 &&
			el.parentNode.contains( document.getElementById( id ) );
	} ) );
	check( `${ skin }: each chart's description is its own`, descriptions.length === DEMO_CHARTS &&
		descriptions.every( Boolean ), `${ descriptions.filter( Boolean ).length } of ${ descriptions.length }` );
	const name = await page.$$eval( '.ext-inpageplots-chart', ( els ) => els[ 2 ].getAttribute( 'aria-label' ) );
	check( `${ skin }: accessible name from type and title`, name === 'Bar chart: Tickets closed per quarter', name );

	if ( skin === 'chameleon' ) {
		// Data table toggle
		const wrappers = page.locator( '.ext-inpageplots' );
		check( 'a "Show data" button for each collapsed table only',
			await page.locator( '.ext-inpageplots-toggle' ).count() === DEMO_CHARTS - 1 );
		const tickets = wrappers.nth( CHART.tickets );
		const table = tickets.locator( '.ext-inpageplots-table' );
		check( 'collapsed table is hidden', !await table.isVisible() );
		const button = tickets.locator( '.ext-inpageplots-toggle' );
		await button.click();
		check( 'Show data shows the table', await table.isVisible() &&
			await button.getAttribute( 'aria-expanded' ) === 'true' && await button.textContent() === 'Hide data' );
		await button.click();
		check( 'Hide data hides it again', !await table.isVisible() &&
			await button.getAttribute( 'aria-expanded' ) === 'false' );
		check( 'table="open" shows the table with no button',
			await wrappers.nth( CHART.horizontalStacked ).locator( '.ext-inpageplots-table' ).isVisible() &&
			await wrappers.nth( CHART.horizontalStacked ).locator( '.ext-inpageplots-toggle' ).count() === 0 );
		const error = page.locator( '.ext-inpageplots-error' );
		check( 'invalid chart shows an error box', await error.isVisible() &&
			( await error.textContent() ).includes( 'Line 2: "ten" is not a number' ), await error.textContent() );

		// Tooltip on hover
		const ticketsChart = page.locator( '.ext-inpageplots-chart' ).nth( CHART.tickets );
		await ticketsChart.scrollIntoViewIfNeeded();
		const box = await ticketsChart.boundingBox();
		await page.mouse.move( box.x + box.width * 0.2, box.y + box.height * 0.6 );
		await page.waitForTimeout( 400 );
		const tip = await ticketsChart.evaluate( ( el ) => [ ...el.querySelectorAll( 'div' ) ]
			.filter( ( d ) => d.style.display !== 'none' && /Team A/.test( d.textContent ) )
			.map( ( d ) => d.textContent ).join( ' | ' ) );
		check( 'hovering shows a tooltip with category, series and values', /Q1 2026.*Team A: 12.*Team B: 9/.test( tip ), tip );
		await page.screenshot( { path: path.join( OUT, 'desktop-tooltip.png' ), clip: box } );

		// unit="kg" is written without a space and drawn with one
		const kgLabels = await chartState( page, CHART.smoothLine, `( { chart } ) => chart.getZr().storage
			.getDisplayList().map( ( e ) => e.style && e.style.text ).filter( ( t ) => /kg/.test( t || '' ) )` );
		check( 'a letter unit is shown after a space', kgLabels.length > 0 &&
			kgLabels.every( ( t ) => / kg$/.test( t ) ), kgLabels.join( ' | ' ) );

		// Legend toggle
		const legendB = await chartState( page, CHART.tickets, `( { chart } ) => {
			const item = chart.getZr().storage.getDisplayList().find( ( e ) => e.style && e.style.text === 'Team B' );
			const r = item.getBoundingRect().clone(); r.applyTransform( item.getComputedTransform() );
			return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
		}` );
		await page.mouse.click( box.x + legendB.x, box.y + legendB.y );
		await page.waitForTimeout( 300 );
		const selected = await chartState( page, CHART.tickets, '( { chart } ) => chart.getOption().legend[ 0 ].selected' );
		check( 'clicking a legend entry hides that series', selected && selected[ 'Team B' ] === false, JSON.stringify( selected ) );

		// Exploded slice stays out when a slice is clicked
		const issues = page.locator( '.ext-inpageplots-chart' ).nth( CHART.issues );
		await issues.scrollIntoViewIfNeeded();
		const ibox = await issues.boundingBox();
		const slices = `( { chart } ) => {
			const s = chart.getModel().getSeriesByIndex( 0 );
			const d = s.getData();
			return d.mapArray( ( i ) => {
				const l = d.getItemLayout( i );
				const a = ( l.startAngle + l.endAngle ) / 2;
				const r = ( l.r + l.r0 ) / 2;
				return { selected: !!s.isSelected( i ), x: l.cx + r * Math.cos( a ), y: l.cy + r * Math.sin( a ), start: l.startAngle, clockwise: l.clockwise };
			} );
		}`;
		const before = await chartState( page, CHART.issues, slices );
		check( 'explode pulls out the named slice only', JSON.stringify( before.map( ( s ) => s.selected ) ) === '[true,false,false,false]' );
		await page.mouse.click( ibox.x + before[ 3 ].x, ibox.y + before[ 3 ].y );
		await page.mouse.click( ibox.x + before[ 0 ].x, ibox.y + before[ 0 ].y );
		await page.waitForTimeout( 400 );
		const after = await chartState( page, CHART.issues, slices );
		check( 'clicking slices does not change which slices are out', JSON.stringify( after.map( ( s ) => s.selected ) ) === '[true,false,false,false]',
			JSON.stringify( after.map( ( s ) => s.selected ) ) );
		check( 'start="90" begins the first slice at 3 o\'clock', Math.abs( before[ 0 ].start ) < 0.01, before[ 0 ].start );
		const pieStart = await chartState( page, CHART.pie, `( { chart } ) => {
			const d = chart.getModel().getSeriesByIndex( 0 ).getData();
			return { start: d.getItemLayout( 0 ).startAngle, end: d.getItemLayout( 0 ).endAngle,
				clockwise: chart.getOption().series[ 0 ].clockwise };
		}` );
		check( 'direction="counterclockwise" orders slices counterclockwise', pieStart.clockwise === false &&
			Math.abs( pieStart.start ) < 0.01, JSON.stringify( pieStart ) );
		const shadow = await issues.evaluate( ( el ) => /feDropShadow|filter=/.test( el.innerHTML ) );
		check( 'shadow draws a drop shadow in the SVG', shadow );
		await page.screenshot( { path: path.join( OUT, 'desktop-donut.png' ), clip: ibox } );

		// Narrow layout after resizing
		await page.setViewportSize( { width: 400, height: 900 } );
		await page.waitForTimeout( 800 );
		const narrow = await chartState( page, CHART.smwBar, `( { chart, el } ) => {
			const o = chart.getOption();
			return { width: el.clientWidth, svg: el.querySelector( 'svg' ).getAttribute( 'width' ),
				legend: o.legend[ 0 ].type, rotate: o.xAxis[ 0 ].axisLabel.rotate };
		}` );
		check( 'resizing redraws at the new width', Math.abs( narrow.width - Number( narrow.svg ) ) <= 1,
			JSON.stringify( narrow ) );
		check( 'narrow layout: scrolling legend and turned long labels',
			narrow.legend === 'scroll' && narrow.rotate === 45 );
		await page.setViewportSize( { width: 1280, height: 900 } );
		await page.waitForTimeout( 800 );
		const wide = await chartState( page, CHART.smwBar, '( { chart } ) => chart.getOption().xAxis[ 0 ].axisLabel.rotate' );
		check( 'labels turn back when the chart is wide again', wide === undefined || wide === 0, wide );

		// Print
		await page.emulateMedia( { media: 'print' } );
		await page.waitForTimeout( 300 );
		const printed = await page.$$eval( '.ext-inpageplots-chart', ( els ) => els.filter( ( el ) => el.offsetParent && el.querySelector( 'svg' ) ).length );
		check( 'charts are shown when printing', printed === DEMO_CHARTS, printed );
		await page.pdf( { path: path.join( OUT, 'print.pdf' ) } );
		await page.emulateMedia( { media: 'screen' } );
	}

	await page.screenshot( { path: path.join( OUT, `desktop-${ skin }.png` ), fullPage: true } );
	check( `${ skin }: no JavaScript errors`, log.errors.length === 0, log.errors.join( ' / ' ) );
	check( `${ skin }: no requests to other hosts`, [ ...log.hosts ].every( ( h ) => h === wikiHost ), [ ...log.hosts ].join( ', ' ) );
	await context.close();
}

// ---------------------------------------------------------------- Mobile
for ( const device of runs( 'mobile' ) ? [ 'iPhone 13', 'Pixel 7' ] : [] ) {
	const context = await browser.newContext( { ...devices[ device ], ignoreHTTPSErrors: INSECURE } );
	const page = await context.newPage();
	const log = watch( page );
	await page.goto( url( DEMO ), { waitUntil: 'load' } );
	await waitForModule( page );
	await scrollAll( page );
	check( `${ device }: every chart draws`, await drawnCount( page ) === DEMO_CHARTS );
	const fits = await page.$$eval( '.ext-inpageplots-chart', ( els ) => els.every( ( el ) => {
		const svg = el.querySelector( 'svg' );
		return svg && Number( svg.getAttribute( 'width' ) ) <= document.documentElement.clientWidth;
	} ) );
	check( `${ device }: charts fit the screen width`, fits );
	const narrow = await chartState( page, CHART.tickets, '( { chart } ) => chart.getOption().legend[ 0 ].type' );
	check( `${ device }: narrow layout applies`, narrow === 'scroll', narrow );
	const tickets = page.locator( '.ext-inpageplots-chart' ).nth( CHART.tickets );
	await tickets.scrollIntoViewIfNeeded();
	const box = await tickets.boundingBox();
	await page.touchscreen.tap( box.x + box.width * 0.25, box.y + box.height * 0.6 );
	await page.waitForTimeout( 500 );
	const tip = await tickets.evaluate( ( el ) => [ ...el.querySelectorAll( 'div' ) ]
		.filter( ( d ) => d.style.display !== 'none' && /Team A/.test( d.textContent ) ).length );
	check( `${ device }: tapping shows a tooltip`, tip > 0 );
	await page.screenshot( { path: path.join( OUT, `mobile-${ device.replace( / /g, '-' ) }-tooltip.png` ), clip: box } );
	const button = page.locator( '.ext-inpageplots' ).nth( CHART.tickets ).locator( '.ext-inpageplots-toggle' );
	await button.tap();
	check( `${ device }: tapping "Show data" shows the table`,
		await page.locator( '.ext-inpageplots' ).nth( CHART.tickets ).locator( '.ext-inpageplots-table' ).isVisible() );
	await page.screenshot( { path: path.join( OUT, `mobile-${ device.replace( / /g, '-' ) }.png` ), fullPage: true } );
	check( `${ device }: no JavaScript errors`, log.errors.length === 0, log.errors.join( ' / ' ) );
	await context.close();
}

// ---------------------------------------------------------------- Slice labels
if ( runs( 'slices' ) ) {
	// In the page: the labels of a pie as drawn, and what is wrong with them
	const LABELS = `( { chart, el } ) => {
		const series = chart.getModel().getSeriesByIndex( 0 );
		const data = series.getData();
		const problems = [];
		const labels = [];
		data.each( ( i ) => {
			const sector = data.getItemGraphicEl( i );
			const text = sector.getTextContent();
			if ( !text || text.ignore || text.invisible || !text.style.text ) {
				return;
			}
			const rect = text.getBoundingRect().clone();
			rect.applyTransform( text.getComputedTransform() );
			const inside = data.getItemModel( i ).get( [ 'label', 'position' ] ) === 'inside';
			const label = { name: data.getName( i ), text: text.style.text, inside,
				x: rect.x, y: rect.y, x2: rect.x + rect.width, y2: rect.y + rect.height };
			if ( rect.x < 0 || rect.y < 0 || label.x2 > el.clientWidth || label.y2 > el.clientHeight ) {
				problems.push( label.name + ' is cut off' );
			}
			if ( inside ) {
				const points = [ [ label.x, label.y ], [ label.x2, label.y ], [ label.x, label.y2 ], [ label.x2, label.y2 ] ];
				if ( !points.every( ( p ) => sector.contain( p[ 0 ], p[ 1 ] ) ) ) {
					problems.push( label.name + ' leaves its slice' );
				}
			} else {
				const l = data.getItemLayout( i );
				const dx = Math.max( label.x - l.cx, 0, l.cx - label.x2 );
				const dy = Math.max( label.y - l.cy, 0, l.cy - label.y2 );
				if ( Math.hypot( dx, dy ) < l.r ) {
					problems.push( label.name + ' is on the disc' );
				}
			}
			labels.forEach( ( other ) => {
				if ( label.x < other.x2 && other.x < label.x2 && label.y < other.y2 && other.y < label.y2 ) {
					problems.push( label.name + ' overlaps ' + other.name );
				}
			} );
			labels.push( label );
		} );
		return { labels, problems, slices: data.count(), height: el.clientHeight, width: el.clientWidth };
	}`;
	const AUTO = 0, INSIDE = 1, OUTSIDE = 2, NONE = 3, MANY = 4, MANY_AUTO = 5, DARK = 6;
	const sizes = {
		desktop: { viewport: { width: 1280, height: 900 } },
		'iPhone 13': devices[ 'iPhone 13' ],
		'320 px': { viewport: { width: 320, height: 640 } }
	};
	await Promise.all( Object.entries( sizes ).map( async ( [ name, device ] ) => {
		const isWide = name === 'desktop';
		const context = await browser.newContext( { ...device, ignoreHTTPSErrors: INSECURE } );
		const page = await context.newPage();
		const log = watch( page );
		await page.goto( url( SLICES ), { waitUntil: 'load' } );
		await waitForModule( page );
		const n = await scrollAll( page );
		await page.waitForTimeout( 1500 );
		const states = [];
		for ( let i = 0; i < n; i++ ) {
			states.push( await chartState( page, i, LABELS ) );
		}
		const problems = [];
		states.forEach( ( s, i ) => s.problems.forEach( ( p ) => problems.push( `${ i }: ${ p }` ) ) );
		check( `${ name }: slice labels are whole and do not overlap`, problems.length === 0, problems.join( ', ' ) );
		check( `${ name }: slicelabels="yes" labels every slice`, [ INSIDE, OUTSIDE, MANY, DARK ].every(
			( i ) => states[ i ].labels.length === states[ i ].slices ),
		states.map( ( s ) => `${ s.labels.length }/${ s.slices }` ).join( ' ' ) );
		check( `${ name }: slicelabels="no" labels none`, states[ NONE ].labels.length === 0 );
		check( `${ name }: labelsinside="no" calls out every label`, states[ OUTSIDE ].labels.every( ( l ) => !l.inside ) );
		check( `${ name }: labelsinside="yes" puts labels inside`, states[ INSIDE ].labels.filter( ( l ) => l.inside ).length >= 3,
			states[ INSIDE ].labels.map( ( l ) => `${ l.name }: ${ l.inside }` ).join( ', ' ) );
		check( `${ name }: a low chart grows for its labels, and only that one`, states[ MANY ].height > 200 &&
			[ AUTO, NONE, MANY_AUTO ].every( ( i ) => states[ i ].height === 400 ), states.map( ( s ) => s.height ).join( ' ' ) );
		if ( name === 'iPhone 13' ) {
			check( 'iPhone 13: auto labels the large slices', states[ AUTO ].labels.length >= 3 );
		}
		if ( isWide ) {
			check( 'auto labels every slice of a wide chart', states[ AUTO ].labels.length === states[ AUTO ].slices );
		} else {
			check( `${ name }: auto has no call-outs`, [ AUTO, MANY_AUTO ].every(
				( i ) => states[ i ].labels.every( ( l ) => l.inside ) ),
			`${ states[ AUTO ].labels.length } inside` );
		}
		await page.screenshot( { path: path.join( OUT, `slices-${ name.replace( / /g, '-' ) }.png` ), fullPage: true } );

		// Hide the largest slice as the legend does
		await chartState( page, OUTSIDE, `( { chart } ) => {
			chart.dispatchAction( { type: 'legendToggleSelect', name: 'North America' } );
		}` );
		await page.waitForTimeout( 1200 );
		const hidden = await chartState( page, OUTSIDE, LABELS );
		check( `${ name }: hiding a slice places the other labels anew`, hidden.slices === 4 &&
			hidden.labels.length === 4 && hidden.problems.length === 0 &&
			hidden.labels.some( ( l ) => /58/.test( l.text ) ), JSON.stringify( hidden.labels.map( ( l ) => l.text ) ) + hidden.problems );
		if ( isWide ) {
			await page.setViewportSize( { width: 420, height: 900 } );
			await page.waitForTimeout( 1500 );
			const small = await chartState( page, OUTSIDE, LABELS );
			check( 'a hidden slice stays hidden, and labels fit, after resizing', small.slices === 4 &&
				small.labels.length === 4 && small.problems.length === 0, small.problems.join( ', ' ) );
			await page.setViewportSize( { width: 1280, height: 900 } );
			await page.waitForTimeout( 1000 );
			await page.pdf( { path: path.join( OUT, 'print-slices.pdf' ) } );
		}
		check( `${ name }: no JavaScript errors from slice labels`, log.errors.length === 0, log.errors.join( ' / ' ) );
		await context.close();
	} ) );
}

// ---------------------------------------------------------------- Without JavaScript
if ( runs( 'nojs' ) ) {
	const context = await browser.newContext( { javaScriptEnabled: false, viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: INSECURE } );
	const page = await context.newPage();
	await page.goto( url( DEMO ) );
	const state = await page.evaluate( () => ( {
		charts: [ ...document.querySelectorAll( '.ext-inpageplots-chart' ) ].filter( ( el ) => el.offsetParent ).length,
		tables: [ ...document.querySelectorAll( '.ext-inpageplots-table' ) ].filter( ( el ) => el.offsetParent ).length,
		captions: [ ...document.querySelectorAll( '.ext-inpageplots-table caption' ) ].filter( ( el ) => el.offsetParent ).length
	} ) );
	check( 'without JavaScript: no chart areas, every table shown with its title', state.charts === 0 &&
		state.tables === DEMO_CHARTS && state.captions === DEMO_CHARTS, JSON.stringify( state ) );
	await page.screenshot( { path: path.join( OUT, 'nojs.png' ), fullPage: true } );
	await context.close();
}

// ---------------------------------------------------------------- Newer PlotSpec version
if ( runs( 'version' ) ) {
	const context = await browser.newContext( { viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: INSECURE } );
	const page = await context.newPage();
	const log = watch( page );
	await page.route( /title=InPagePlots_demo/, async ( route ) => {
		const response = await route.fetch();
		// Parsoid writes the quotes in the attribute as they are, the legacy parser as entities
		const body = ( await response.text() ).replace( /\{(&quot;|")version\1:1,/, '{$1version$1:2,' );
		await route.fulfill( { response, body } );
	} );
	await page.goto( url( DEMO ) );
	await waitForModule( page );
	await page.waitForTimeout( 800 );
	const first = page.locator( '.ext-inpageplots' ).first();
	const message = await first.locator( '.ext-inpageplots-message' ).textContent().catch( () => '' );
	check( 'a newer PlotSpec version shows the reload message', /newer version/.test( message ), message );
	check( '... and shows the data table instead', await first.locator( '.ext-inpageplots-table' ).isVisible() );
	check( '... without a JavaScript error', log.errors.length === 0, log.errors.join( ' / ' ) );
	await context.close();
}

// ---------------------------------------------------------------- Escaping
if ( runs( 'escaping' ) ) {
	const context = await browser.newContext( { viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: INSECURE } );
	const page = await context.newPage();
	const log = watch( page );
	await page.goto( url( ESCAPING ) );
	await waitForModule( page );
	await page.waitForFunction( () => document.querySelector( '.ext-inpageplots-chart svg' ), null, { timeout: 10000 } );
	const chart = page.locator( '.ext-inpageplots-chart' ).first();
	const box = await chart.boundingBox();
	await page.mouse.move( box.x + box.width * 0.3, box.y + box.height * 0.6 );
	await page.waitForTimeout( 400 );
	await page.locator( '.ext-inpageplots-toggle' ).click();
	await page.waitForTimeout( 200 );
	const state = await page.evaluate( () => ( {
		xss: window.__xss,
		imgs: document.querySelectorAll( '.ext-inpageplots img' ).length,
		scripts: document.querySelectorAll( '.ext-inpageplots script' ).length,
		caption: document.querySelector( '.ext-inpageplots-table caption' ).textContent,
		tip: [ ...document.querySelectorAll( '.ext-inpageplots-chart div' ) ].map( ( d ) => d.textContent ).join( ' ' )
	} ) );
	check( 'editor text never runs as code', state.xss === undefined && state.imgs === 0 && state.scripts === 0 &&
		log.dialogs === 0, JSON.stringify( { xss: state.xss, imgs: state.imgs, scripts: state.scripts } ) );
	check( 'editor text shows literally in caption and tooltip', state.caption.includes( '<img src=x' ) &&
		state.tip.includes( '<img src=x' ), state.tip.slice( 0, 120 ) );
	await page.screenshot( { path: path.join( OUT, 'escaping.png' ), fullPage: true } );
	await context.close();
}

// ---------------------------------------------------------------- Fifty charts on a phone
if ( runs( 'fifty' ) ) {
	const context = await browser.newContext( { ...devices[ 'Pixel 7' ], ignoreHTTPSErrors: INSECURE } );
	const page = await context.newPage();
	const log = watch( page );
	const cdp = await context.newCDPSession( page );
	await cdp.send( 'Emulation.setCPUThrottlingRate', { rate: 4 } );
	const start = Date.now();
	await page.goto( url( FIFTY ), { waitUntil: 'load' } );
	await waitForModule( page );
	const loaded = Date.now() - start;
	const drawStart = Date.now();
	const n = await scrollAll( page );
	const drawn = await drawnCount( page );
	const perChart = ( Date.now() - drawStart ) / n;
	const longTasks = await page.evaluate( () => new Promise( ( resolve ) => {
		let worst = 0;
		new PerformanceObserver( ( list ) => list.getEntries().forEach( ( e ) => {
			worst = Math.max( worst, e.duration );
		} ) ).observe( { type: 'longtask', buffered: true } );
		setTimeout( () => resolve( worst ), 200 );
	} ) );
	check( 'fifty charts of 100 values all draw on a phone (CPU slowed 4×)', drawn === 50, `${ drawn } drawn` );
	check( '... page ready quickly', loaded < 8000, `${ loaded } ms to load` );
	check( '... each chart draws without noticeable delay', perChart < 400,
		`${ Math.round( perChart ) } ms per chart while scrolling, longest task ${ Math.round( longTasks ) } ms` );
	check( '... no JavaScript errors', log.errors.length === 0, log.errors.join( ' / ' ) );
	await context.close();
}

await browser.close();
fs.writeFileSync( path.join( OUT, 'results.json' ), JSON.stringify( results, null, '\t' ) );
const failed = results.filter( ( r ) => !r.ok ).length;
console.log( `\n${ results.length - failed } passed, ${ failed } failed` );
process.exit( failed ? 1 : 0 );
