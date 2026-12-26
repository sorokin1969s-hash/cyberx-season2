import type { Prize, PublicRatingResponse, SpinRecord } from '@/types'
import { loadPrizes, savePrizes } from '@/lib/storage'

const API_URL = 'https://cyberx-wheel-api.sorokin1969s.workers.dev'

export const DB_UPDATED_EVENT = 'cyberx:db-updated'

export interface DbData {
  spins: SpinRecord[]
  prizes: Prize[]
}

export interface Session {
  token: string
  expiresAt: string
  adminName?: string
}

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function apiRequest<T>(path: string, { method = 'GET', body, token }: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(API_URL + path, {
      method,
      cache: 'no-store',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Нет соединения с защищённым сервером. Проверьте интернет и повторите.')
  }
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (!response.ok) {
    throw new ApiError(response.status, data?.error?.code || 'API_ERROR', data?.error?.message || `Ошибка сервера (${response.status})`)
  }
  return data as T
}

export async function loginSpin(password: string): Promise<Session> {
  return apiRequest<Session>('/api/auth/spin', { method: 'POST', body: { password } })
}

export async function loginAdmin(password: string): Promise<Session> {
  return apiRequest<Session>('/api/auth/admin', { method: 'POST', body: { password } })
}

export async function logoutSession(token: string): Promise<void> {
  return apiRequest<void>('/api/auth/logout', { method: 'POST', token })
}

export async function lookupParticipant(token: string, phone: string): Promise<{ firstName: string; lastName: string } | null> {
  const data = await apiRequest<{ participant: { firstName: string; lastName: string } | null }>('/api/admin/lookup', { method: 'POST', token, body: { phone } })
  return data.participant
}

export async function createSpin(token: string, input: { spinId: string; participant: { firstName: string; lastName: string; phone: string }; prizeId: string }): Promise<SpinRecord> {
  const data = await apiRequest<{ spin: SpinRecord }>('/api/admin/spins', { method: 'POST', token, body: input })
  return data.spin
}

export async function getAdminDb(token: string): Promise<DbData> {
  return apiRequest<DbData>('/api/admin/db', { token })
}

export async function saveAdminPrizes(token: string, prizes: Prize[]): Promise<Prize[]> {
  const data = await apiRequest<{ prizes: Prize[] }>('/api/admin/prizes', { method: 'PUT', token, body: { prizes } })
  return data.prizes
}

export async function updateAdminSpin(token: string, id: string, patch: { firstName?: string; lastName?: string; phone?: string; prizeId?: string; admin?: string }): Promise<SpinRecord> {
  const data = await apiRequest<{ spin: SpinRecord }>(`/api/admin/spins/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: patch })
  return data.spin
}

export async function deleteAdminSpin(token: string, id: string): Promise<void> {
  return apiRequest<void>(`/api/admin/spins/${encodeURIComponent(id)}`, { method: 'DELETE', token })
}

export async function clearAdminSpins(token: string): Promise<void> {
  return apiRequest<void>('/api/admin/spins', { method: 'DELETE', token })
}

export async function getPublicRating(): Promise<PublicRatingResponse> {
  return apiRequest<PublicRatingResponse>('/api/public/rating')
}

/** Синхронизирует только публичные призы; персональная история через этот канал не передаётся. */
export async function syncFromCloud(): Promise<boolean> {
  const data = await apiRequest<{ prizes: Prize[] }>('/api/public/prizes')
  if (data.prizes.length < 2) return false
  const changed = JSON.stringify(data.prizes) !== JSON.stringify(loadPrizes())
  if (!changed) return false
  savePrizes(data.prizes)
  window.dispatchEvent(new Event(DB_UPDATED_EVENT))
  return true
}

export async function initSync() {
  try { await syncFromCloud() } catch { /* Публичный кэш призов доступен и офлайн. */ }
}
