export class ApiError extends Error {
  constructor(public statusCode: number, public code: string, message: string, public retryAfterSeconds?: number) { super(message); }
}
