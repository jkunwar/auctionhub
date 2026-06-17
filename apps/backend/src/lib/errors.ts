export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string,
    public readonly fields?: Record<string, string>,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export class ValidationError extends AppError {
  constructor(fields: Record<string, string>, message = 'Validation failed') {
    super('VALIDATION_ERROR', 422, message, fields)
    this.name = 'ValidationError'
  }
}

export class BadRequestError extends AppError {
  constructor(code: string, message: string) {
    super(code, 400, message)
    this.name = 'BadRequestError'
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super('NOT_FOUND', 404, message)
    this.name = 'NotFoundError'
  }
}

export class UnauthorizedError extends AppError {
  constructor(code: string, message: string) {
    super(code, 401, message)
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends AppError {
  constructor(code: string, message: string) {
    super(code, 403, message)
    this.name = 'ForbiddenError'
  }
}

export class ConflictError extends AppError {
  constructor(code: string, message: string) {
    super(code, 409, message)
    this.name = 'ConflictError'
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Service temporarily unavailable') {
    super('SERVICE_UNAVAILABLE', 503, message)
    this.name = 'ServiceUnavailableError'
  }
}
