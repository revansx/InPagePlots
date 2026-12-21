<?php

namespace MediaWiki\Extension\InPagePlots;

use Exception;

/**
 * A chart that cannot be drawn. Carries a message key and plain-text
 * parameters, and the line in the tag body where the problem was found.
 */
class PlotException extends Exception {

	private string $messageKey;
	private array $params;
	private ?int $lineNumber;

	/**
	 * @param string $messageKey
	 * @param array $params Plain-text message parameters
	 * @param int|null $lineNumber Line in the tag body, counted from 1
	 */
	public function __construct( string $messageKey, array $params = [], ?int $lineNumber = null ) {
		parent::__construct( $messageKey );
		$this->messageKey = $messageKey;
		$this->params = $params;
		$this->lineNumber = $lineNumber;
	}

	public function getMessageKey(): string {
		return $this->messageKey;
	}

	public function getParams(): array {
		return $this->params;
	}

	public function getLineNumber(): ?int {
		return $this->lineNumber;
	}

	/**
	 * Copy of this error, located on the given line.
	 *
	 * @param int $lineNumber
	 * @return self
	 */
	public function atLine( int $lineNumber ): self {
		return new self( $this->messageKey, $this->params, $lineNumber );
	}
}
