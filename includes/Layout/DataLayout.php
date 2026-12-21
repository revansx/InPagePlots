<?php

namespace MediaWiki\Extension\InPagePlots\Layout;

use MediaWiki\Extension\InPagePlots\CsvRow;
use MediaWiki\Extension\InPagePlots\PlotException;

/**
 * Turns rows of fields into a chart's data. Each chart type names the
 * layout it reads; a new kind of data, such as x–y pairs, is a new layout.
 */
interface DataLayout {

	/**
	 * Name stored in PlotSpec data as "layout".
	 */
	public function getName(): string;

	/**
	 * @param CsvRow[] $rows
	 * @return array JSON-safe data, including a "layout" key
	 * @throws PlotException
	 */
	public function read( array $rows ): array;

	/**
	 * Number of series (slices, for one-series layouts) in read data.
	 */
	public function countSeries( array $data ): int;

	/**
	 * Number of values in read data.
	 */
	public function countValues( array $data ): int;

	/**
	 * The data as table rows for the data table: header cells first.
	 *
	 * @param array $data
	 * @return array{0:string[],1:array[]} Header cells, then rows of cells
	 *  (strings for labels, float or null for values)
	 */
	public function toTable( array $data ): array;
}
