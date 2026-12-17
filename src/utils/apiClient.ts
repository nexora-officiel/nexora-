// In-memory session token store (never persisted in localStorage or sessionStorage)
let memoryAuthToken: string | null = null;
let memoryGuestId: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token && token.trim() ? token.trim() : null;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export function getGuestClientId(): string {
  if (memoryGuestId) return memoryGuestId;
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2, 12)}`;
  memoryGuestId = `guest_${random}`;
  return memoryGuestId;
}

export function apiFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'NEXORA');
  headers.set('X-Nexora-Client-Id', getGuestClientId());

  if (memoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: 'same-origin',
  });
}
