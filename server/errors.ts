/** Controlled errors: the only failures a client ever sees in detail. */
import type { ApiErrorCode } from '../shared/actions';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly details: string[] | undefined;

  constructor(code: ApiErrorCode, message: string, details?: string[]) {
    super(message);
    this.code = code;
    this.details = details?.length ? details : undefined;
  }
}

export const HTTP_STATUS: Record<ApiErrorCode, number> = {
  unauthenticated: 401,
  account_inactive: 403,
  forbidden: 403,
  invalid_input: 400,
  not_found: 404,
  conflict: 409,
  internal: 500,
};

export const invalid = (message: string, details?: string[]) => new ApiError('invalid_input', message, details);
export const forbidden = (message: string) => new ApiError('forbidden', message);
export const notFound = (what: string) => new ApiError('not_found', `${what} was not found.`);
export const conflict = (message: string) => new ApiError('conflict', message);
