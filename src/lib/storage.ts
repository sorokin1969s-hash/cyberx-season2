import type { Prize, RatingRow } from '@/types'

const PRIZES_KEY = 'cyberx_prizes'
const PRIZES_VERSION_KEY = 'cyberx_prizes_version'

/** Имена доступны интерфейсу после серверной авторизации; хешей и паролей в браузере больше нет. */
export const ADMIN_NAMES = ['Саша', 'Оля', 'Миша', 'Сережа']

export const DEFAULT_PRIZES: Prize[] = [
  { id: 'p75', label: '75 бонусов', weight: 45, color: '#22d3ee', kind: 'points', points: 75 },
  { id: 'p100', label: '100 бонусов', weight: 25, color: '#a3e635', kind: 'points', points: 100 },
  { id: 'p150', label: '150 бонусов', weight: 15, color: '#facc15', kind: 'points', points: 150 },
  { id: 'p200', label: '200 бонусов', weight: 9, color: '#fb923c', kind: 'points', points: 200 },
  { id: 'flash', label: 'Энергетик «Флэш»', weight: 3, color: '#f472b6', kind: 'item', points: 0 },
  { id: 'm200', label: '200 ₽ на баланс', weight: 2, color: '#34d399', kind: 'money', points: 0, money: 200 },
  { id: 'm3000', label: '3000 ₽ на баланс', weight: 1, color: '#ffd700', kind: 'money', points: 0, money: 3000, highlight: true },
]

const PALETTE = ['#22d3ee', '#a3e635', '#facc15', '#fb923c', '#f472b6', '#38bdf8', '#c084fc', '#4ade80']
const PRIZES_VERSION = 4

export function nextColor(existing: Prize[]): string {
  return PALETTE[existing.length % PALETTE.length]
}

function bonusLabel(label: string): string {
  return label.replace(/баллов/g, 'бонусов').replace(/балла/g, 'бонуса').replace(/балл(?!ы)/g, 'бонус')
}

/** Кэшируются только публичные призы. Телефоны и история в localStorage не сохраняются. */
export function loadPrizes(): Prize[] {
  let prizes = DEFAULT_PRIZES
  try {
    const raw = localStorage.getItem(PRIZES_KEY)
    if (raw != null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length >= 2) prizes = parsed
    }
  } catch {
    prizes = DEFAULT_PRIZES
  }
  const version = Number(localStorage.getItem(PRIZES_VERSION_KEY)) || 1
  if (version < PRIZES_VERSION) {
    const ids = new Set(prizes.map((p) => p.id))
    prizes = [...prizes, ...DEFAULT_PRIZES.filter((p) => !ids.has(p.id))]
      .map((p) => ({ ...p, label: bonusLabel(p.label) }))
    savePrizes(prizes)
    localStorage.setItem(PRIZES_VERSION_KEY, String(PRIZES_VERSION))
  }
  return prizes
}

export function savePrizes(prizes: Prize[]) {
  localStorage.setItem(PRIZES_KEY, JSON.stringify(prizes))
}

/** Строит рейтинг только внутри авторизованной админ-панели. */
export function buildRating(spins: import('@/types').SpinRecord[]): RatingRow[] {
  const map = new Map<string, RatingRow>()
  for (const spin of spins) {
    const row = map.get(spin.phone)
    if (row) {
      row.spins += 1
      row.totalPoints += spin.points
      if (spin.prizeKind === 'item') row.energy += 1
      row.money += spin.money ?? 0
      if (!row.firstName) {
        row.firstName = spin.firstName
        row.lastName = spin.lastName
      }
    } else {
      map.set(spin.phone, {
        firstName: spin.firstName,
        lastName: spin.lastName,
        phone: spin.phone,
        spins: 1,
        totalPoints: spin.points,
        energy: spin.prizeKind === 'item' ? 1 : 0,
        money: spin.money ?? 0,
      })
    }
  }
  return Array.from(map.values()).sort((a, b) => b.spins - a.spins || b.totalPoints - a.totalPoints)
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 6) return phone
  return `+7 ${digits.slice(-10, -8)} *** *** ** ${digits.slice(-2)}`
}

export function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 10 && digits.length <= 11
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const last10 = digits.slice(-10)
  return last10.length === 10 ? '7' + last10 : digits
}

export function uid(): string {
  return crypto.randomUUID().replaceAll('-', '')
}
