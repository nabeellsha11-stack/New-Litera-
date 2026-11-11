// One way to call the backend, so each page does not repeat the error handling.
// It never throws: it answers with the data, or with a message that is safe to show.
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; message: string }

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return { ok: false, status: res.status, message: typeof data.message === 'string' ? data.message : 'Gagal. Coba lagi.' }
    }
    return { ok: true, data: data as T }
  } catch {
    return { ok: false, status: 0, message: 'Server tidak terjangkau. Coba lagi sebentar lagi.' }
  }
}
