export class ApiError extends Error {
  /** 0 means the server was never reached, so the request may or may not have been saved. */
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      cache: 'no-store',
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch (reason) {
    if (init?.signal?.aborted) throw reason;
    throw new ApiError('No connection. Check the internet and try again.', 0);
  }

  const payload = await response.json().catch(() => null) as { error?: string } | null;
  if (response.status === 401 && /^\/owner(\/|$)/.test(window.location.pathname)) {
    window.location.assign('/owner-login');
  }
  if (!response.ok) {
    throw new ApiError(payload?.error || `Request failed (${response.status}).`, response.status);
  }
  if (payload === null) throw new ApiError('The server returned an invalid response.', response.status);
  return payload as T;
}
