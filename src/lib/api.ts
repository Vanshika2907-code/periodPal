export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) { super(message); this.name = 'ApiError'; this.status = status }
}

let accessToken: string | null = null
export function setAccessToken(token: string | null) { accessToken = token }

export async function apiRequest<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('authorization', `Bearer ${accessToken}`)
  if (init.body !== undefined && !headers.has('content-type')) headers.set('content-type', 'application/json')
  let response: Response
  try { response = await fetch(`/api${path}`, { ...init, headers }) }
  catch { throw new ApiError('Could not reach the Period Pal server. Your changes have not been synced.', 0) }
  const payload = await response.json().catch(() => null) as { error?: unknown } | null
  if (!response.ok) throw new ApiError(typeof payload?.error === 'string' ? payload.error : 'The server could not save this change.', response.status)
  return payload as T
}

export function recordWrite<T>(collection: string, record: T, existing: boolean) {
  const item = record as T & { id: string }
  const path = `/${collection}${existing ? `/${encodeURIComponent(item.id)}` : ''}`
  return apiRequest(path, { method: existing ? 'PUT' : 'POST', body: JSON.stringify({ record }) })
}

export function recordDelete(collection: string, id: string) {
  return apiRequest(`/${collection}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function downloadStoredExport() {
  const result = await apiRequest<{ exportedAt: string; data: unknown }>('/export')
  const file = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = `period-pal-export-${result.exportedAt.slice(0, 10)}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
