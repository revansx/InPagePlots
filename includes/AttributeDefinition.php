<?php

namespace MediaWiki\Extension\InPagePlots;

/**
 * The declaration of one tag attribute: its name, kind of value, allowed
 * values or range, and default.
 */
final class AttributeDefinition {

	/** One of a fixed list of words */
	public const ENUM = 'enum';
	/** yes or no; a bare attribute means yes */
	public const BOOL = 'bool';
	/** yes, no or auto; a bare attribute means yes */
	public const YES_NO_AUTO = 'yesnoauto';
	/** A whole number within a range */
	public const INT = 'int';
	/** Any number */
	public const NUMBER = 'number';
	/** Plain text, without surrounding spaces */
	public const TEXT = 'text';
	/**
	 * A unit shown after values. MediaWiki trims attribute values, so a unit
	 * that starts with a letter is given its separating space here.
	 */
	public const UNIT = 'unit';
	/** A comma-separated list of names */
	public const NAMES = 'names';
	/** A comma-separated list of colours */
	public const COLORS = 'colors';
	/** yes, no or percent; normalised to none, normal or percent */
	public const STACKED = 'stacked';

	public function __construct(
		public readonly string $name,
		public readonly string $kind,
		public readonly mixed $default = null,
		public readonly array $values = [],
		public readonly ?int $min = null,
		public readonly ?int $max = null
	) {
	}
}
