/*
 * Builds resources/lib/echarts/echarts.js from scripts/echarts/entry.mjs and
 * copies the licence files of everything bundled. The ECharts version is
 * pinned in package.json.
 */
'use strict';

const path = require( 'path' );
const fs = require( 'fs' );
const esbuild = require( 'esbuild' );

const root = path.resolve( __dirname, '../..' );
const outDir = path.join( root, 'resources/lib/echarts' );
const version = require( path.join( root, 'node_modules/echarts/package.json' ) ).version;
const zrenderVersion = require( path.join( root, 'node_modules/zrender/package.json' ) ).version;

esbuild.build( {
	entryPoints: [ path.join( __dirname, 'entry.mjs' ) ],
	bundle: true,
	format: 'cjs',
	platform: 'browser',
	target: 'es2017',
	minify: true,
	legalComments: 'none',
	define: { 'process.env.NODE_ENV': '"production"' },
	banner: {
		js: `/*! Apache ECharts ${ version } (custom build for InPagePlots; Apache-2.0) ` +
			`with ZRender ${ zrenderVersion } (BSD-3-Clause) and tslib (0BSD). ` +
			'See LICENSE, NOTICE and README.md in this folder. */'
	},
	outfile: path.join( outDir, 'echarts.js' )
} ).then( () => {
	fs.copyFileSync( path.join( root, 'node_modules/echarts/LICENSE' ), path.join( outDir, 'LICENSE' ) );
	fs.copyFileSync( path.join( root, 'node_modules/echarts/NOTICE' ), path.join( outDir, 'NOTICE' ) );
	fs.copyFileSync( path.join( root, 'node_modules/zrender/LICENSE' ), path.join( outDir, 'LICENSE-zrender' ) );
	fs.copyFileSync( path.join( root, 'node_modules/tslib/LICENSE.txt' ), path.join( outDir, 'LICENSE-tslib' ) );
	const size = fs.statSync( path.join( outDir, 'echarts.js' ) ).size;
	// eslint-disable-next-line no-console
	console.log( `Built ECharts ${ version }: ${ Math.round( size / 1024 ) } KiB` );
} );
