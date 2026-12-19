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

export interface SafeJsonResult<T> {
  data: T | null;
  isProxyRedirect: boolean;
  isJson: boolean;
}

export async function readJsonResponse<T = unknown>(
  res: Response
): Promise<SafeJsonResult<T>> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json');
  const isProxyRedirect =
    res.redirected ||
    (!isJson &&
      contentType.includes('text/html') &&
      res.url.includes('__cookie_check'));

  if (!isJson) {
    // Still attempt parsing only if content-type is empty and body isn't HTML
    if (!contentType) {
      try {
        const text = await res.text();
        if (text && !text.trimStart().startsWith('<')) {
          return {
            data: JSON.parse(text) as T,
            isProxyRedirect: false,
            isJson: true,
          };
        }
        return {
          data: null,
          isProxyRedirect: text.includes('__cookie_check'),
          isJson: false,
        };
      } catch {
        return { data: null, isProxyRedirect, isJson: false };
      }
    }
    return { data: null, isProxyRedirect, isJson: false };
  }

  try {
    const data = (await res.json()) as T;
    return { data, isProxyRedirect: false, isJson: true };
  } catch {
    return { data: null, isProxyRedirect, isJson: false };
  }
}

export function inferMediaMimeType(file: File): string {
  const rawType = (file.type || '').split(';')[0].trim().toLowerCase();
  if (rawType === 'image/jpg' || rawType === 'image/pjpeg') return 'image/jpeg';
  if (rawType === 'image/x-png') return 'image/png';
  if (rawType && rawType !== 'application/octet-stream') return rawType;

  const lowerName = (file.name || '').toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.gif')) return 'image/gif';
  if (lowerName.endsWith('.webm')) return 'video/webm';
  if (lowerName.endsWith('.mov')) return 'video/quicktime';
  if (lowerName.endsWith('.m4v')) return 'video/x-m4v';
  if (lowerName.endsWith('.3gp')) return 'video/3gpp';
  if (lowerName.endsWith('.mkv')) return 'video/x-matroska';
  if (lowerName.endsWith('.mp4')) return 'video/mp4';

  return 'application/octet-stream';
}

