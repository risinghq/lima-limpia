import { type ContentfulStatusCode, HttpStatus } from './http-status';

export class AppError extends Error {
  readonly statusCode: ContentfulStatusCode;

  constructor(message: string, statusCode: ContentfulStatusCode) {
    super(message);
    this.statusCode = statusCode;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed') {
    super(message, HttpStatus.BAD_REQUEST);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, HttpStatus.NOT_FOUND);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, HttpStatus.FORBIDDEN);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(message, HttpStatus.CONFLICT);
  }
}

/** A service this deployment depends on is not configured. */
export class UnavailableError extends AppError {
  constructor(message = 'Service unavailable') {
    super(message, HttpStatus.SERVICE_UNAVAILABLE);
  }
}

/** A service this deployment depends on answered with an error or not at all. */
export class UpstreamError extends AppError {
  constructor(message = 'Upstream service failed', options?: ErrorOptions) {
    super(message, HttpStatus.BAD_GATEWAY);
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}
