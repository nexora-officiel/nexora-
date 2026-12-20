const AUTH_TOKEN_STORAGE_KEY = 'nexora_session_token_v1';
const GUEST_ID_STORAGE_KEY = 'nexora_guest_id_v1';

function readStoredString(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const val = window.localStorage.getItem(key);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredString(key: string, value: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (value && value.trim()) {
      window.localStorage.setItem(key, value.trim());
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

// Persistent session token & guest client ID (cleared only on explicit logout)
let memoryAuthToken: string | null = readStoredString(AUTH_TOKEN_STORAGE_KEY);
let memoryGuestId: string | null = readStoredString(GUEST_ID_STORAGE_KEY);

export function setAuthToken(token: string | null): void {
  const clean = token && token.trim() ? token.trim() : null;
  memoryAuthToken = clean;
  writeStoredString(AUTH_TOKEN_STORAGE_KEY, clean);
}

export function getAuthToken(): string | null {
  if (!memoryAuthToken) {
    memoryAuthToken = readStoredString(AUTH_TOKEN_STORAGE_KEY);
  }
  return memoryAuthToken;
}

export function getGuestClientId(): string {
  if (memoryGuestId) return memoryGuestId;
  const stored = readStoredString(GUEST_ID_STORAGE_KEY);
  if (stored) {
    memoryGuestId = stored;
    return memoryGuestId;
  }
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2, 12)}`;
  memoryGuestId = `guest_${random}`;
  writeStoredString(GUEST_ID_STORAGE_KEY, memoryGuestId);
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

export interface MediaUploadProgressResult {
  status: number;
  ok: boolean;
  isProxyRedirect: boolean;
  data: {
    ok?: boolean;
    url?: string;
    mediaType?: 'video' | 'image';
    error?: string;
  } | null;
}

export function uploadMediaWithProgress(
  blob: Blob,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<MediaUploadProgressResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media/upload', true);
    xhr.withCredentials = true;
    xhr.timeout = 120_000;

    const normalizedType =
      contentType.split(';')[0].trim().toLowerCase() || 'application/octet-stream';
    xhr.setRequestHeader('Content-Type', normalizedType);
    xhr.setRequestHeader('X-Requested-With', 'NEXORA');
    xhr.setRequestHeader('X-Nexora-Client-Id', getGuestClientId());
    if (memoryAuthToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${memoryAuthToken}`);
    }

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
    }

    xhr.onload = () => {
      const ct = (xhr.getResponseHeader('content-type') || '').toLowerCase();
      const responseUrl = xhr.responseURL || '';
      const rawText = xhr.responseText || '';
      const isProxyRedirect =
        responseUrl.includes('__cookie_check') ||
        (ct.includes('text/html') && rawText.includes('__cookie_check'));

      let parsed: MediaUploadProgressResult['data'] = null;
      if (ct.includes('application/json') || (!ct && rawText && !rawText.trimStart().startsWith('<'))) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          parsed = null;
        }
      }

      resolve({
        status: xhr.status,
        ok: xhr.status >= 200 && xhr.status < 300,
        isProxyRedirect,
        data: parsed,
      });
    };

    xhr.onerror = () => reject(new Error('network_error'));
    xhr.onabort = () => reject(new Error('upload_aborted'));
    xhr.ontimeout = () => reject(new Error('upload_timeout'));
    xhr.send(blob);
  });
}
