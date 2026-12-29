/**
 * Works out the labels of a pie or donut chart: which go inside their slice,
 * which are called out, where their lines break, and how large the disc and
 * the chart have to be for them. ECharts only draws the result.
 */
'use strict';

const canvas = require( './canvas.js' );

const FONT_SIZE = 12;
const LINE_HEIGHT = 15;
/** Space between two call-outs, one above the other */
const LABEL_GAP = 3;
/** Space between an inside label and the edge of its slice */
const PADDING = 3;
/** Space between a call-out line and its text */
const LINE_DISTANCE = 5;
/** The disc is not made smaller than this for the sake of labels */
const MIN_RADIUS = 80;
/** Width that call-outs get beside the disc before the disc has to be smaller */
const MIN_TEXT_WIDTH = 70;
const MAX_HEIGHT = 1200;
const RADIUS_STEP = 4;

/**
 * Break a text into lines no wider than the given width. A word that is too
 * wide on its own is broken too.
 *
 * @param {string} text
 * @param {number} width
 * @param {Function} measure ( text ) => width
 * @return {string[]}
 */
function wrap( text, width, measure ) {
	const lines = [];
	let line = '';
	text.split( /\s+/ ).forEach( ( word ) => {
		const longer = line ? line + ' ' + word : word;
		if ( measure( longer ) <= width ) {
			line = longer;
			return;
		}
		if ( line ) {
			lines.push( line );
		}
		line = '';
		Array.from( word ).forEach( ( char ) => {
			if ( line && measure( line + char ) > width ) {
				lines.push( line );
				line = '';
			}
			line += char;
		} );
	} );
	lines.push( line );
	return lines;
}

/**
 * Whether a label fits in a slice, with its centre on the slice's middle line.
 *
 * @param {Object} slice { mid, half }: angles in radians, clockwise from 3 o'clock
 * @param {Object} size { width, height } of the label
 * @param {number} at Distance of the label's centre from the disc's centre
 * @param {number} inner Radius of the hole
 * @param {number} outer Radius of the disc
 * @return {boolean}
 */
function fitsAt( slice, size, at, inner, outer ) {
	const x = at * Math.cos( slice.mid );
	const y = at * Math.sin( slice.mid );
	const w = size.width / 2;
	const h = size.height / 2;
	const farthest = Math.hypot( Math.abs( x ) + w, Math.abs( y ) + h );
	if ( farthest > outer - PADDING ) {
		return false;
	}
	const nearest = Math.hypot(
		Math.max( 0, Math.abs( x ) - w ),
		Math.max( 0, Math.abs( y ) - h )
	);
	if ( inner > 0 && nearest < inner + PADDING ) {
		return false;
	}
	if ( slice.half >= Math.PI - 1e-6 ) {
		return true;
	}
	// How far the label's corners are on the slice's side of each straight edge
	const isInside = ( side ) => {
		const angle = slice.mid + side * slice.half;
		return [ [ x - w, y - h ], [ x + w, y - h ], [ x - w, y + h ], [ x + w, y + h ] ].every(
			( [ cx, cy ] ) => side * ( cx * Math.sin( angle ) - cy * Math.cos( angle ) ) >= PADDING );
	};
	// More than half the disc: what is left out is a wedge, and being clear of one edge is enough.
	return slice.half <= Math.PI / 2 ?
		isInside( 1 ) && isInside( -1 ) :
		isInside( 1 ) || isInside( -1 );
}

/**
 * The best place for a label inside its slice.
 *
 * @param {Object} slice
 * @param {Object} size
 * @param {number} inner
 * @param {number} outer
 * @return {number|null} Distance from the disc's centre, or null if it does not fit
 */
function findInside( slice, size, inner, outer ) {
	const preferred = inner > 0 ? ( inner + outer ) / 2 : outer * 0.62;
	for ( let offset = 0; offset < outer; offset += 2 ) {
		for ( const at of [ preferred + offset, preferred - offset ] ) {
			if ( at > 0 && at < outer && fitsAt( slice, size, at, inner, outer ) ) {
				return at;
			}
		}
	}
	return null;
}

/**
 * Move boxes that are one above the other apart, each as little as possible.
 *
 * @param {Object[]} boxes { y: wanted centre, height }, in order; y is changed
 * @param {number} limit Boxes stay between -limit and limit
 * @return {boolean} Whether there is room for all
 */
function spread( boxes, limit ) {
	// Boxes that touch form a group, placed around the average of what they want.
	const groups = [];
	boxes.forEach( ( box ) => {
		let group = { boxes: [ box ], height: box.height, wanted: box.y - box.height / 2 };
		const place = () => {
			group.top = Math.max( -limit, Math.min( limit - group.height, group.wanted ) );
		};
		place();
		while ( groups.length ) {
			const last = groups[ groups.length - 1 ];
			if ( last.top + last.height <= group.top ) {
				break;
			}
			groups.pop();
			const count = last.boxes.length + group.boxes.length;
			group = {
				boxes: last.boxes.concat( group.boxes ),
				height: last.height + group.height,
				wanted: ( last.wanted * last.boxes.length +
					( group.wanted - last.height ) * group.boxes.length ) / count
			};
			place();
		}
		groups.push( group );
	} );
	groups.forEach( ( group ) => {
		let y = group.top;
		group.boxes.forEach( ( box ) => {
			box.y = y + box.height / 2;
			y += box.height;
		} );
	} );
	return boxes.reduce( ( sum, box ) => sum + box.height, 0 ) <= limit * 2;
}

/**
 * Where each slice is. Slices hidden with the legend take no space.
 *
 * @param {Object} spec
 * @param {string[]} hidden Labels of hidden slices
 * @return {Object[]} { label, value, percent, mid, half }
 */
function getSlices( spec, hidden ) {
	const items = spec.data.items.filter( ( item ) => !hidden.includes( item.label ) );
	const sum = items.reduce( ( total, item ) => total + item.value, 0 );
	const direction = spec.options.direction === 'counterclockwise' ? -1 : 1;
	let angle = ( ( spec.options.start || 0 ) - 90 ) / 180 * Math.PI;
	return items.map( ( item ) => {
		// ECharts makes all slices the same size when every value is 0.
		const half = Math.PI * ( sum ? item.value / sum : 1 / items.length );
		const mid = angle + direction * half;
		angle += direction * half * 2;
		return {
			label: item.label,
			value: item.value,
			percent: sum ? Math.round( item.value / sum * 10000 ) / 100 : 0,
			mid,
			half
		};
	} );
}

/**
 * @param {Object} spec PlotSpec
 * @param {Object} ctx { narrow, width, height, fontFamily, hidden }
 * @param {Object} margins Space taken by the title and legend
 * @param {Object} formatters { value, percent }
 * @return {Object} { center, radius, inner, height, forced, slices, labels }.
 *  labels, by slice name: { text, inside, x, y, align, points }, in pixels from
 *  the corner of the chart; for a pulled-out slice, as if it were not pulled out.
 */
function arrange( spec, ctx, margins, formatters ) {
	const o = spec.options;
	const width = ctx.width || 600;
	const show = o.slicelabels || 'auto';
	const placement = o.labelsinside || 'auto';
	const forced = show === 'yes';
	const hasLabels = forced || ( show === 'auto' && !!( o.labels || o.percent ) );
	const hasCallouts = forced || !ctx.narrow;
	// A call-out line goes away from the disc, then sideways to the text.
	const line = ctx.narrow ? { out: 8, side: 8 } : { out: 15, side: 20 };
	const pulled = ( o.explode || [] ).length ? ( o.explodeoffset || 10 ) : 0;
	const hole = spec.type === 'donut' ? ( o.hole || 50 ) / 100 : 0;
	const widths = new Map();
	const measure = ( text ) => {
		if ( !widths.has( text ) ) {
			widths.set( text, canvas.textWidth( text, FONT_SIZE, ctx.fontFamily ) );
		}
		return widths.get( text );
	};
	const widest = ( lines ) => Math.max( ...lines.map( measure ) );

	const slices = getSlices( spec, ctx.hidden || [] ).map( ( slice ) => {
		const value = o.labels ? formatters.value( slice.value ) : '';
		const percent = o.percent ? formatters.percent( slice.percent ) : '';
		const numbers = value && percent ? `${ value } (${ percent })` : value || percent;
		const variants = [ numbers ? [ slice.label, numbers ] : [ slice.label ] ];
		if ( placement === 'yes' && numbers ) {
			variants.push( [ percent || value ] );
		}
		return Object.assign( slice, {
			variants: variants.map( ( lines ) => ( {
				lines,
				size: { width: widest( lines ), height: lines.length * LINE_HEIGHT }
			} ) ),
			callout: slice.label + ( value ? ': ' + value : '' ) + ( percent ? ` (${ percent })` : '' ),
			offset: ( o.explode || [] ).includes( slice.label ) ? pulled : 0
		} );
	} );

	const halfWidth = ( width - margins.left - margins.right ) / 2;
	const beside = pulled + line.out + line.side + LINE_DISTANCE;
	const minRadius = Math.max( 40, Math.min( MIN_RADIUS, halfWidth - beside - MIN_TEXT_WIDTH ) );
	const minTextWidth = Math.max( 20, Math.min( MIN_TEXT_WIDTH, halfWidth - beside - minRadius ) );

	/**
	 * Place the call-outs on one side of the disc.
	 *
	 * @param {Object[]} called Slices
	 * @param {number} radius
	 * @param {number} limit Half the height there is
	 * @param {number} lift How far from the middle call-outs want to be; above 1,
	 *  those near the top and bottom move past the disc, where there is more width
	 * @return {Object} { boxes, fits, wraps }
	 */
	const placeSide = ( called, radius, limit, lift ) => {
		const reach = radius + pulled + line.out;
		// Text beside the middle of the disc starts further out than text near its top.
		const startAt = ( { slice, y, height: boxHeight } ) => {
			const nearest = Math.max( 0, Math.abs( y ) - boxHeight / 2 );
			const edge = Math.sqrt( Math.max( 0, reach * reach - nearest * nearest ) );
			// Above and below the disc, the lines stay side by side.
			const own = Math.min( Math.abs( Math.cos( slice.mid ) ), 0.6 ) * reach;
			return Math.max( edge, own ) + line.side + LINE_DISTANCE;
		};
		const boxes = called.map( ( slice ) => ( {
			slice, wanted: lift * reach * Math.sin( slice.mid ), y: 0, height: 0, lines: null
		} ) ).sort( ( a, b ) => a.wanted - b.wanted );
		boxes.forEach( ( box ) => {
			box.y = box.wanted;
		} );
		let hasRoom = true;
		// Where a text is decides how it wraps, which decides where the others are.
		// Texts only get narrower, so this settles.
		for ( let round = 0; round < 10; round++ ) {
			let isChanged = false;
			boxes.forEach( ( box ) => {
				const space = Math.max( minTextWidth, halfWidth - startAt( box ) );
				if ( !box.lines || widest( box.lines ) > space ) {
					box.lines = wrap( box.slice.callout, space, measure );
					box.height = box.lines.length * LINE_HEIGHT + LABEL_GAP;
					isChanged = true;
				}
			} );
			if ( !isChanged ) {
				break;
			}
			boxes.forEach( ( box ) => {
				box.y = box.wanted;
			} );
			hasRoom = spread( boxes, limit );
		}
		boxes.forEach( ( box ) => {
			box.start = startAt( box );
		} );
		return {
			boxes,
			fits: hasRoom && boxes.every( ( box ) => box.start + widest( box.lines ) <= halfWidth ),
			wraps: boxes.some( ( box ) => box.lines.length > 1 )
		};
	};

	/**
	 * Place the labels in and around a disc of the given size.
	 *
	 * @param {number} radius
	 * @param {number} room Height there is
	 * @return {Object} { radius, inside, sides, fits, wraps }
	 */
	const place = ( radius, room ) => {
		const inside = [];
		const called = { left: [], right: [] };
		( hasLabels ? slices : [] ).forEach( ( slice ) => {
			for ( const { lines, size } of placement === 'no' ? [] : slice.variants ) {
				const distance = findInside( slice, size, radius * hole, radius );
				if ( distance !== null ) {
					inside.push( { slice, lines, distance } );
					return;
				}
			}
			if ( hasCallouts ) {
				called[ Math.cos( slice.mid ) < 0 ? 'left' : 'right' ].push( slice );
			}
		} );
		const placeLifted = ( slicesOfSide ) => {
			const unlifted = placeSide( slicesOfSide, radius, room / 2, 1 );
			return unlifted.fits ? unlifted : placeSide( slicesOfSide, radius, room / 2, 1.5 );
		};
		const sides = { left: placeLifted( called.left ), right: placeLifted( called.right ) };
		return {
			radius,
			inside,
			sides,
			fits: sides.left.fits && sides.right.fits,
			wraps: sides.left.wraps || sides.right.wraps
		};
	};

	const getRoom = ( chartHeight ) => Math.max( 40, chartHeight - margins.top - margins.bottom );
	const getMaxRadius = ( chartHeight ) => Math.max( 15, Math.min(
		Math.min( width, chartHeight ) * 0.375,
		getRoom( chartHeight ) * 0.45 - pulled,
		halfWidth - pulled - 5
	) );

	/**
	 * The largest disc that leaves room for its labels. A disc a little smaller
	 * is better than call-outs of several lines.
	 *
	 * @param {number} chartHeight
	 * @return {Object} { best: null if the labels do not fit, fallback }
	 */
	const search = ( chartHeight ) => {
		const room = getRoom( chartHeight );
		const max = getMaxRadius( chartHeight );
		const comfortable = Math.max( Math.min( max, minRadius ), max * 0.75 );
		let found = null;
		let radius = max;
		for ( ;; ) {
			const result = place( radius, room );
			if ( result.fits && !( found && result.wraps ) ) {
				found = result;
			}
			if ( radius <= minRadius || ( found && ( !found.wraps || radius <= comfortable ) ) ) {
				break;
			}
			const next = radius - RADIUS_STEP;
			radius = Math.max( minRadius, found ? Math.max( comfortable, next ) : next );
		}
		return { best: found, fallback: place( comfortable, room ) };
	};

	let height = ctx.height || 400;
	let { best, fallback } = search( height );
	if ( forced && ( !best || best.radius < minRadius ) ) {
		while ( height < MAX_HEIGHT && !( getMaxRadius( height ) >= minRadius &&
			place( minRadius, getRoom( height ) ).fits ) ) {
			height = Math.min( MAX_HEIGHT, height + 10 );
		}
		( { best, fallback } = search( height ) );
		if ( !best ) {
			// Taller is not possible: the smallest disc leaves the most room.
			fallback = place( minRadius, getRoom( height ) );
		}
	}

	const plan = best || fallback;
	const cx = margins.left + halfWidth;
	const cy = margins.top + getRoom( height ) / 2;
	const labels = new Map();
	plan.inside.forEach( ( { slice, lines, distance } ) => {
		labels.set( slice.label, {
			text: lines.join( '\n' ),
			inside: true,
			x: cx + distance * Math.cos( slice.mid ),
			y: cy + distance * Math.sin( slice.mid ),
			align: 'center',
			points: null
		} );
	} );
	[ [ 'left', -1 ], [ 'right', 1 ] ].forEach( ( [ side, sign ] ) => {
		plan.sides[ side ].boxes.forEach( ( { slice, lines, start, y } ) => {
			const nx = Math.cos( slice.mid );
			const ny = Math.sin( slice.mid );
			// ECharts moves the label along with a pulled-out slice.
			const x = cx + sign * start - slice.offset * nx;
			const lineY = cy + y - slice.offset * ny;
			labels.set( slice.label, {
				text: lines.join( '\n' ),
				inside: false,
				x,
				y: lineY,
				align: side === 'left' ? 'right' : 'left',
				points: [
					[ cx + plan.radius * nx, cy + plan.radius * ny ],
					[ x - sign * ( LINE_DISTANCE + line.side ), lineY ],
					[ x - sign * LINE_DISTANCE, lineY ]
				]
			} );
		} );
	} );
	return {
		center: [ cx, cy ],
		radius: plan.radius,
		inner: plan.radius * hole,
		height,
		forced,
		slices,
		labels
	};
}

module.exports = { FONT_SIZE, LINE_HEIGHT, arrange, wrap, findInside, spread };
