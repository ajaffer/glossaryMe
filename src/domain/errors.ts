/** Base class for errors that are part of a service's contract (not bugs). */
export class DomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

/** Thrown by GetTerm / UpdateTerm / RemoveTerm when no term has the given key. */
export class TermNotFound extends DomainError {
  constructor(readonly key: string) {
    super(`No term found for key "${key}"`)
  }
}

/** Thrown by a TermExtractor when extraction fails (network, auth, bad output). */
export class ExtractionError extends DomainError {
  constructor(
    message: string,
    readonly status: number = 0,
  ) {
    super(message)
  }
}

/** Thrown by UpdateGlossary when the supplied backup blob is not valid. */
export class InvalidBackup extends DomainError {
  constructor(message: string) {
    super(message)
  }
}
