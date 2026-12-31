export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
  });
}

export async function apiGet<T>(path: string): Promise<T> {
  const response = await apiFetch(path);
  if (!response.ok) {
    const error = new Error(`Request failed: ${response.status}`) as Error & { status: number };
    error.status = response.status;
    throw error;
  }
  return response.json() as Promise<T>;
}

export async function apiSend(path: string, method: string, body?: unknown, keepalive = false): Promise<Response> {
  const headers = body === undefined || body instanceof FormData ? undefined : { "Content-Type": "application/json" };
  const encoded = body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body);
  const small = typeof encoded === "string" && encoded.length < 60000;
  return apiFetch(path, {
    method,
    headers,
    body: encoded,
    keepalive: keepalive && small,
  });
}
