<?php

namespace MediaWiki\Extension\InPagePlots\ChartType;

use MediaWiki\Extension\InPagePlots\AttributeDefinition;
use MediaWiki\Extension\InPagePlots\Layout\DataLayout;
use MediaWiki\Extension\InPagePlots\PlotException;

/**
 * One kind of chart. Chart types are registered by name through the
 * InPagePlotsChartTypes extension attribute; adding one needs no change to
 * the parser, the tag handler or other chart types.
 */
interface ChartType {

	/**
	 * Value of the type attribute that selects this chart type.
	 */
	public function getName(): string;

	/**
	 * How this chart type reads the tag body.
	 */
	public function getLayout(): DataLayout;

	/**
	 * Names of the attributes this chart type accepts, apart from type.
	 *
	 * @return string[]
	 */
	public function getAttributeNames(): array;

	/**
	 * Attributes this chart type declares itself, in addition to the core
	 * schema. Their names must also be listed by getAttributeNames().
	 *
	 * @return AttributeDefinition[]
	 */
	public function getOwnAttributes(): array;

	/**
	 * Defaults that differ from the schema's for this chart type.
	 *
	 * @return array name => value
	 */
	public function getDefaultOverrides(): array;

	/**
	 * Checks that involve more than one attribute, or attributes and data.
	 *
	 * @param array $options Every accepted attribute, with defaults applied
	 * @param array $data As read by the layout
	 * @throws PlotException
	 */
	public function validate( array $options, array $data ): void;

	/**
	 * Message key for the chart type's name, as used in the accessible name,
	 * for example "Bar chart".
	 */
	public function getLabelMessageKey(): string;

	/**
	 * ResourceLoader modules the browser needs for this chart type beyond
	 * ext.inPagePlots, such as a module registering a client-side builder.
	 *
	 * @return string[]
	 */
	public function getClientModules(): array;
}
