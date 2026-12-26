import { useState } from 'react'
import { isValidPhone, normalizePhone } from '@/lib/storage'
import { loginSpin, lookupParticipant } from '@/lib/sync'

interface SpinDialogProps {
  onConfirm: (firstName: string, lastName: string, phone: string, token: string) => void
  onClose: () => void
}

function toPhoneValue(raw: string): string {
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('7') || digits.startsWith('8')) digits = digits.slice(1)
  return '+7' + digits.slice(0, 10)
}

export function SpinDialog({ onConfirm, onClose }: SpinDialogProps) {
  const [phone, setPhone] = useState('+7')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const phoneDigits = phone.replace(/\D/g, '').slice(-10)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValidPhone(phone) || phoneDigits.length < 10) {
      setError('Введите корректный номер телефона (10 цифр после +7)')
      return
    }
    if (!password) {
      setError('Введите пароль администратора')
      return
    }
    setBusy(true)
    setError('')
    try {
      const session = await loginSpin(password)
      const known = await lookupParticipant(session.token, normalizePhone(phone))
      if (!known && (!firstName.trim() || !lastName.trim())) {
        setError('Новый участник: введите имя и фамилию')
        return
      }
      onConfirm(
        known?.firstName ?? firstName.trim(),
        known?.lastName ?? lastName.trim(),
        normalizePhone(phone),
        session.token,
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось проверить данные')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
      onClick={(e) => !busy && e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Данные участника"
    >
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <h2 className="mb-4 text-lg font-bold text-slate-100">Данные участника</h2>

        <label className="mb-3 block text-sm text-slate-300">
          Телефон
          <input
            autoFocus
            value={phone}
            onChange={(e) => { setPhone(toPhoneValue(e.target.value)); setError('') }}
            className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            placeholder="+7 9123456789"
            inputMode="tel"
            disabled={busy}
          />
        </label>

        <p className="mb-3 text-xs leading-relaxed text-slate-500">
          Для существующего участника имя и фамилию можно оставить пустыми — сервер найдёт их после проверки пароля.
        </p>

        <label className="mb-3 block text-sm text-slate-300">
          Имя
          <input
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            placeholder="Иван"
            disabled={busy}
          />
        </label>
        <label className="mb-3 block text-sm text-slate-300">
          Фамилия
          <input
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            placeholder="Иванов"
            disabled={busy}
          />
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Пароль администратора
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400"
            placeholder="••••"
            disabled={busy}
          />
        </label>

        {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={busy}
            className="flex-1 rounded-md bg-cyan-500 px-4 py-2 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-300"
          >
            {busy ? 'Проверяем…' : 'Крутить!'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-slate-600 px-4 py-2 text-slate-300 transition hover:bg-slate-800 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-slate-500"
          >
            Отмена
          </button>
        </div>
      </form>
    </div>
  )
}
