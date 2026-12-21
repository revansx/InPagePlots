/**
 * Client-side chart builders by chart type. A builder turns a PlotSpec into
 * an ECharts option object. Other extensions that register a chart type in
 * PHP register its builder here, from a module listed by the chart type's
 * getClientModules().
 */
'use strict';

const builders = Object.create( null );

module.exports = {
	/**
	 * @param {string} type Chart type name
	 * @param {Function} build ( spec, ctx ) => ECharts option object
	 */
	register( type, build ) {
		builders[ type ] = build;
	},

	/**
	 * @param {string} type
	 * @return {Function|null}
	 */
	get( type ) {
		return builders[ type ] || null;
	}
};
