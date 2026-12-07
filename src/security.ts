import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { ApiError } from './errors.js';

export const SESSION_COOKIE = 'outreach_session';
export const SECURE_SESSION_COOKIE = '__Host-outreach_session';
export const CSRF_HEADER = 'x-csrf-token';
export const CSP = "default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";

export function trustLocalProxy(address: string, hop: number) {
  return hop === 0 && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address);
}
export const cookieName = (request: FastifyRequest) => request.protocol === 'https' ? SECURE_SESSION_COOKIE : SESSION_COOKIE;
export function sessionToken(request: FastifyRequest): string | undefined {
  if (request.headers.authorization) return /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization)?.[1];
  const value = request.cookies[cookieName(request)];
  return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}
export const csrfFor = (token: string) => createHmac('sha256', token).update('outreach-browser-csrf-v1').digest('hex');
export function assertBrowserOrigin(request: FastifyRequest, devOrigin: string) {
  const origin = request.headers.origin;
  if (request.headers['sec-fetch-site'] === 'cross-site' || (origin && origin !== `${request.protocol}://${request.host}` && origin !== devOrigin)) {
    throw new ApiError(403, 'ORIGIN_REJECTED', 'This request must come from the outreach workspace.');
  }
}
export function assertCsrf(request: FastifyRequest, token: string, devOrigin: string) {
  assertBrowserOrigin(request, devOrigin);
  const supplied = request.headers[CSRF_HEADER];
  const expected = csrfFor(token);
  if (typeof supplied !== 'string' || !/^[a-f0-9]{64}$/.test(supplied) || !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) {
    throw new ApiError(403, 'CSRF_REJECTED', 'Refresh the workspace before making changes.');
  }
}
