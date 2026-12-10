export async function safeFetchJson<T = Record<string, unknown>>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(url, options);
  const rawText = await res.text();
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();

  let data: unknown = null;
  if (trimmed) {
    try {
      data = JSON.parse(trimmed);
    } catch {
      if (!res.ok) {
        throw new Error(
          `Request failed (${res.status}). Please try again in a moment.`
        );
      }
      throw new Error(
        'Server returned an unexpected response format. Please try again.'
      );
    }
  }

  if (!res.ok) {
    const errObj = data as { error?: string; message?: string } | null;
    throw new Error(
      errObj?.error ||
        errObj?.message ||
        `Request failed (${res.status}). Please try again.`
    );
  }

  return (data ?? {}) as T;
}
