export class ApiError extends Error {
  constructor(public status: number, message: string, public code = 'REQUEST_FAILED') {
    super(message);
  }
}
export function requireValue<T>(value: T, message = 'Record not found'): NonNullable<T> {
  if (value === null || value === undefined) throw new ApiError(404, message, 'NOT_FOUND');
  return value;
}
