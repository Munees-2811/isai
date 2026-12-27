export async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', ...init?.headers },
    });
    if (!response.ok) {
      throw new Error(`Provider returned HTTP ${response.status}.`);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Provider request timed out.');
    }
    throw error instanceof Error ? error : new Error('Provider request failed.');
  } finally {
    clearTimeout(timer);
  }
}

export function safeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Provider is temporarily unavailable.';
}
