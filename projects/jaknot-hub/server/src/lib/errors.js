export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export class ValidationError extends AppError {
  constructor(details) { super(400, 'VALIDATION_ERROR', 'Request validation failed', details); }
}
export class NotFoundError extends AppError {
  constructor(what = 'Resource') { super(404, 'NOT_FOUND', `${what} not found`); }
}
export class ConflictError extends AppError {
  constructor(code, message) { super(409, code, message); }
}
/** The supplier site refused access (401/403/429, CAPTCHA, robots). We stop and report; we never work around it. */
export class BlockedError extends AppError {
  constructor(reason, message) { super(423, 'SUPPLIER_BLOCKED', message || `Supplier access stopped: ${reason}`); this.reason = reason; }
}
