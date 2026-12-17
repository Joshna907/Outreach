import type { AiStatus, Draft, Extraction, GenerationMode, Match, Profile, ProfileInput, Startup } from './model.js';

export class RequestError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
const storageKey = 'startup-outreach.workspace.v1';
type Session = { csrfToken: string; expiresAt: string };

class ApiClient {
  private session: Session | null = null;
  private connecting: Promise<void> | null = null;
  private legacyToken: string | null = null;
  constructor() {
    // Read the old credential only for one-time server-side migration. Never write
    // an authentication token to browser storage again.
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as { token?: string; expiresAt?: string } | null;
      if (stored?.token && /^[a-f0-9]{64}$/.test(stored.token) && Date.parse(stored.expiresAt ?? '') > Date.now()) this.legacyToken = stored.token;
    } catch { /* Old storage is optional. */ }
  }
  private forget() {
    this.session = null;
    this.legacyToken = null;
    try { localStorage.removeItem(storageKey); } catch { /* Optional old storage. */ }
  }
  async connect(): Promise<void> {
    if (this.session) return;
    if (this.connecting) return this.connecting;
    this.connecting = (async () => {
      try {
        this.session = await this.request<Session>('/v1/browser-session', {}, false);
      } catch (error) {
        if (!(error instanceof RequestError) || error.status !== 401) throw error;
        try {
          this.session = await this.request<Session>('/v1/browser-session', {
            method: 'POST', body: '{}', headers: this.legacyToken ? { authorization: `Bearer ${this.legacyToken}` } : undefined,
          }, false);
        } catch (migrationError) {
          if (!(migrationError instanceof RequestError) || migrationError.status !== 401 || !this.legacyToken) throw migrationError;
          this.session = await this.request<Session>('/v1/browser-session', { method: 'POST', body: '{}' }, false);
        }
      }
      this.legacyToken = null;
      try { localStorage.removeItem(storageKey); } catch { /* Cookie remains the sole credential. */ }
    })().finally(() => { this.connecting = null; });
    return this.connecting;
  }
  private async request<T>(path: string, init: RequestInit = {}, authenticated = true): Promise<T> {
    const headers = new Headers(init.headers);
    if (authenticated) {
      if (!this.session) throw new RequestError(401, 'UNAUTHORIZED', 'Your workspace has expired. Start a new workspace to continue.');
      if (!['GET', 'HEAD', 'OPTIONS'].includes(init.method ?? 'GET')) headers.set('x-csrf-token', this.session.csrfToken);
    }
    if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
    let response: Response;
    try { response = await fetch(path, { ...init, credentials: 'same-origin', headers }); }
    catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new RequestError(0, 'NETWORK', 'Could not reach the app. Please try again.');
    }
    if (!response.ok) {
      if (response.status === 401 && authenticated) this.forget();
      const result = await response.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
      throw new RequestError(response.status, result?.error?.code ?? 'REQUEST_ERROR', result?.error?.message ?? 'Something went wrong. Please try again.');
    }
    return response.status === 204 ? undefined as T : await response.json() as T;
  }
  async profile() {
    try { return await this.request<Profile>('/v1/profile'); }
    catch (error) { if (error instanceof RequestError && error.code === 'PROFILE_REQUIRED') return null; throw error; }
  }
  saveProfile(profile: ProfileInput) { return this.request<Profile>('/v1/profile', { method: 'PUT', body: JSON.stringify(profile) }); }
  extract(file: File) {
    const data = new FormData(); data.append('file', file);
    return this.request<Extraction>('/v1/resume/extract', { method: 'POST', body: data });
  }
  startups() { return this.request<{ startups: Startup[] }>('/v1/startups?limit=50', {}, false); }
  matches(filters: { sector: string; location: string }, signal: AbortSignal) {
    const query = new URLSearchParams({ limit: '50' });
    if (filters.sector) query.set('sector', filters.sector);
    if (filters.location) query.set('location', filters.location);
    return this.request<{ matches: Match[] }>(`/v1/matches?${query}`, { signal });
  }
  aiStatus() { return this.request<AiStatus>('/v1/ai/status', { signal: AbortSignal.timeout(10000) }, false); }
  drafts(offset = 0) { return this.request<{ drafts: Draft[] }>(`/v1/drafts?limit=20&offset=${offset}`); }
  draft(id: string, signal: AbortSignal) { return this.request<Draft>(`/v1/drafts/${encodeURIComponent(id)}`, { signal }); }
  createDraft(startupId: string, founderId: string, generationMode: GenerationMode, externalAiConsent = false, projectIndex?: number, profileUpdatedAt?: string) {
    return this.request<Draft>('/v1/drafts', { method: 'POST', body: JSON.stringify({ startupId, founderId, generationMode, externalAiConsent, projectIndex, profileUpdatedAt }) });
  }
  saveDraft(id: string, patch: { subject?: string; body?: string; status?: Draft['status'] }) {
    return this.request<Draft>(`/v1/drafts/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
  }
  deleteDraft(id: string) { return this.request<void>(`/v1/drafts/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
}
export const api = new ApiClient();
export function errorMessage(error: unknown): string {
  if (error instanceof RequestError) {
    if (error.code === 'AI_CONSENT_REQUIRED') return error.message;
    if (error.code === 'AI_INSUFFICIENT_EVIDENCE') return error.message;
    if (error.code === 'AI_INVALID_OUTPUT') return 'The AI draft did not pass our checks. Try again or use a template.';
    if (error.code === 'AI_TIMEOUT') return 'AI drafting took too long. Try again or use a template.';
    if (['AI_QUOTA_EXCEEDED', 'AI_CONTEXT_TOO_LARGE'].includes(error.code)) return error.message;
    if (error.code.startsWith('AI_')) return 'AI drafting is unavailable right now. You can use a template instead.';
    if (error.status === 429) return 'You have made several requests. Please wait a minute before trying again.';
    if (error.status === 401) return 'Your workspace session has expired. Start a new workspace to continue.';
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
