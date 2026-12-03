import "server-only";

export class HttpError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, url: string) {
    super(`Request to ${url} failed with status ${status}.`);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Minimal JSON fetch helper shared by every integration client.
 *
 * Adds a timeout, surfaces non-2xx responses as {@link HttpError}, and keeps
 * provider clients free of boilerplate.
 */
export async function requestJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = 15_000, ...rest } = init;

  const response = await fetch(url, {
    ...rest,
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new HttpError(response.status, body, url);
  }

  return (await response.json()) as T;
}
