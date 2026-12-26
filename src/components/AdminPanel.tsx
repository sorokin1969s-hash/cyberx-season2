import { useState } from 'react'
import type { Prize, SpinRecord } from '@/types'
import { ADMIN_NAMES, buildRating, maskPhone, nextColor, uid } from '@/lib/storage'
import {
  clearAdminSpins,
  deleteAdminSpin,
  getAdminDb,
  loginAdmin,
  logoutSession,
  saveAdminPrizes,
  updateAdminSpin,
} from '@/lib/sync'

interface AdminPanelProps {
  prizes: Prize[]
  onSavePrizes: (prizes: Prize[]) => void
  onClose: () => void
}

type Tab = 'prizes' | 'participants' | 'history' | 'cloud'

interface EditDraft {
  firstName: string
  lastName: string
  phone: string
  prizeId: string
  admin: string
}

export function AdminPanel({ prizes, onSavePrizes, onClose }: AdminPanelProps) {
  const [password, setPassword] = useState('')
  const [adminToken, setAdminToken] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [authError, setAuthError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<Tab>('prizes')
  const [draft, setDraft] = useState<Prize[]>(prizes)
  const [spins, setSpins] = useState<SpinRecord[]>([])
  const [confirmReset, setConfirmReset] = useState(false)
  const [newLabel, setNewLabel] = useState('')
  const [newPoints, setNewPoints] = useState('')
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editDraft, setEditDraft] = useState<EditDraft>({ firstName: '', lastName: '', phone: '', prizeId: '', admin: '' })
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fmtTs = (ts: number) => new Date(ts).toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  })

  const tryUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setAuthError('')
    try {
      const session = await loginAdmin(password)
      const db = await getAdminDb(session.token)
      setAdminToken(session.token)
      setSpins(db.spins)
      setDraft(db.prizes)
      setUnlocked(true)
    } catch (cause) {
      setAuthError(cause instanceof Error ? cause.message : 'Не удалось войти')
    } finally {
      setBusy(false)
    }
  }

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true)
    setActionError('')
    try { await action() } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Операция не выполнена')
    } finally { setBusy(false) }
  }

  const logout = () => {
    void runAction(async () => {
      await logoutSession(adminToken)
      setAdminToken('')
      setPassword('')
      setUnlocked(false)
    })
  }

  const updateDraft = (id: string, patch: Partial<Prize>) => {
    setDraft((current) => current.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }

  const save = () => {
    const valid = draft.filter((p) => p.label.trim() && p.weight > 0)
    if (valid.length < 2) return
    void runAction(async () => {
      const saved = await saveAdminPrizes(adminToken, valid)
      setDraft(saved)
      onSavePrizes(saved)
    })
  }

  const addPrize = () => {
    if (!newLabel.trim()) return
    const points = parseInt(newPoints, 10)
    setDraft((current) => [...current, {
      id: uid(), label: newLabel.trim(), weight: 10, color: nextColor(current),
      kind: points > 0 ? 'points' : 'item', points: points > 0 ? points : 0,
    }])
    setNewLabel('')
    setNewPoints('')
  }

  const totalWeight = draft.reduce((sum, p) => sum + Math.max(0, p.weight), 0) || 1

  const resetAll = () => {
    void runAction(async () => {
      await clearAdminSpins(adminToken)
      setSpins([])
      setSelectedPhone(null)
      setConfirmReset(false)
    })
  }

  const startEdit = (spin: SpinRecord) => {
    setEditingId(spin.id)
    setDeletingId(null)
    setEditDraft({
      firstName: spin.firstName,
      lastName: spin.lastName,
      phone: spin.phone,
      prizeId: draft.find((p) => p.label === spin.prizeLabel)?.id ?? '',
      admin: spin.admin ?? '',
    })
  }

  const saveEdit = () => {
    if (!editingId || !editDraft.firstName.trim() || !editDraft.lastName.trim() || !editDraft.phone.trim()) return
    void runAction(async () => {
      const saved = await updateAdminSpin(adminToken, editingId, {
        firstName: editDraft.firstName.trim(),
        lastName: editDraft.lastName.trim(),
        phone: editDraft.phone,
        ...(editDraft.prizeId ? { prizeId: editDraft.prizeId } : {}),
        admin: editDraft.admin,
      })
      setSpins((current) => current.map((spin) => spin.id === saved.id ? saved : spin))
      setEditingId(null)
    })
  }

  const confirmDelete = () => {
    if (!deletingId) return
    const id = deletingId
    void runAction(async () => {
      await deleteAdminSpin(adminToken, id)
      setSpins((current) => current.filter((spin) => spin.id !== id))
      setDeletingId(null)
    })
  }

  const inputCls = 'w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-400'
  const tabBtn = (value: Tab) => `rounded-md px-4 py-2 text-sm transition focus:outline-none focus:ring-2 focus:ring-cyan-300 ${tab === value ? 'bg-slate-700 text-slate-100' : 'text-slate-400 hover:bg-slate-800'}`
  const participants = buildRating(spins)
  const selected = selectedPhone ? participants.find((p) => p.phone === selectedPhone) : null
  const participantSpins = selectedPhone ? spins.filter((s) => s.phone === selectedPhone) : []

  const renderSpinRow = (spin: SpinRecord) => {
    if (editingId === spin.id) {
      return (
        <tr key={spin.id} className="bg-slate-800/50">
          <td className="px-3 py-2 whitespace-nowrap text-slate-400">{fmtTs(spin.ts)}</td>
          <td className="px-3 py-2">
            <div className="flex gap-1">
              <input value={editDraft.firstName} onChange={(e) => setEditDraft((d) => ({ ...d, firstName: e.target.value }))} className={inputCls} placeholder="Имя" aria-label="Имя" />
              <input value={editDraft.lastName} onChange={(e) => setEditDraft((d) => ({ ...d, lastName: e.target.value }))} className={inputCls} placeholder="Фамилия" aria-label="Фамилия" />
            </div>
          </td>
          <td className="px-3 py-2"><input value={editDraft.phone} onChange={(e) => setEditDraft((d) => ({ ...d, phone: e.target.value }))} className={inputCls} placeholder="Телефон" aria-label="Телефон" /></td>
          <td className="px-3 py-2">
            <select value={editDraft.prizeId} onChange={(e) => setEditDraft((d) => ({ ...d, prizeId: e.target.value }))} className={inputCls} aria-label="Приз">
              <option value="">Оставить: {spin.prizeLabel}</option>
              {draft.map((prize) => <option key={prize.id} value={prize.id}>{prize.label}</option>)}
            </select>
          </td>
          <td className="px-3 py-2">
            <select value={editDraft.admin} onChange={(e) => setEditDraft((d) => ({ ...d, admin: e.target.value }))} className={inputCls} aria-label="Админ">
              <option value="">—</option>
              {ADMIN_NAMES.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </td>
          <td className="px-3 py-2">
            <div className="flex gap-1 whitespace-nowrap">
              <button disabled={busy} onClick={saveEdit} className="rounded-md bg-cyan-500 px-2 py-1 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40">Сохранить</button>
              <button disabled={busy} onClick={() => setEditingId(null)} className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800">Отмена</button>
            </div>
          </td>
        </tr>
      )
    }
    return (
      <tr key={spin.id}>
        <td className="px-3 py-2 whitespace-nowrap text-slate-400">{fmtTs(spin.ts)}</td>
        <td className="px-3 py-2">{spin.firstName} {spin.lastName}</td>
        <td className="px-3 py-2 text-slate-400">{maskPhone(spin.phone)}</td>
        <td className="px-3 py-2 text-cyan-300">{spin.prizeLabel}{spin.points > 0 ? ` (${spin.points})` : spin.money ? ` (${spin.money} ₽)` : ''}</td>
        <td className="px-3 py-2 text-slate-400">{spin.admin ?? '—'}</td>
        <td className="px-3 py-2">
          {deletingId === spin.id ? (
            <div className="flex gap-1 whitespace-nowrap">
              <button disabled={busy} onClick={confirmDelete} className="rounded-md bg-red-500 px-2 py-1 text-xs font-semibold text-white transition hover:bg-red-400 disabled:opacity-40">Удалить?</button>
              <button disabled={busy} onClick={() => setDeletingId(null)} className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800">Нет</button>
            </div>
          ) : (
            <div className="flex gap-1 whitespace-nowrap">
              <button disabled={busy} onClick={() => startEdit(spin)} className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800" aria-label="Редактировать прокрут">Изменить</button>
              <button disabled={busy} onClick={() => { setDeletingId(spin.id); setEditingId(null) }} className="rounded-md px-2 py-1 text-xs text-red-400 transition hover:bg-slate-800" aria-label="Удалить прокрут">✕</button>
            </div>
          )}
        </td>
      </tr>
    )
  }

  const spinsTable = (items: SpinRecord[], limit?: number) => (
    <div className="overflow-x-auto rounded-lg border border-slate-700">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-800 text-slate-300">
          <tr><th className="px-3 py-2">Время</th><th className="px-3 py-2">Участник</th><th className="px-3 py-2">Телефон</th><th className="px-3 py-2">Начисление</th><th className="px-3 py-2">Админ</th><th className="px-3 py-2"></th></tr>
        </thead>
        <tbody className="divide-y divide-slate-800 text-slate-300">{items.slice(0, limit ?? items.length).map(renderSpinRow)}</tbody>
      </table>
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={(e) => !busy && e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label="Панель администратора">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-700 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-100">Админ-панель</h2>
          <button disabled={busy} onClick={onClose} className="rounded-md px-3 py-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200" aria-label="Закрыть">✕</button>
        </div>

        {!unlocked ? (
          <form onSubmit={tryUnlock} className="p-6">
            <label className="block text-sm text-slate-300">
              Пароль администратора
              <input type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-slate-100 outline-none focus:border-cyan-400" placeholder="••••" disabled={busy} />
            </label>
            {authError && <p className="mt-2 text-sm text-red-400">{authError}</p>}
            <button type="submit" disabled={busy} className="mt-4 w-full rounded-md bg-cyan-500 px-4 py-2 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50">{busy ? 'Входим…' : 'Войти'}</button>
          </form>
        ) : (
          <>
            <div className="flex gap-2 border-b border-slate-700 px-6 py-3">
              <button onClick={() => setTab('prizes')} className={tabBtn('prizes')}>Призы и шансы</button>
              <button onClick={() => setTab('participants')} className={tabBtn('participants')}>Участники</button>
              <button onClick={() => setTab('history')} className={tabBtn('history')}>История и сброс</button>
              <button onClick={() => setTab('cloud')} className={tabBtn('cloud')}>Хранение</button>
              <button disabled={busy} onClick={logout} className="ml-auto rounded-md border border-slate-600 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800 disabled:opacity-40">Выйти</button>
            </div>

            <div className="overflow-y-auto p-6">
              {actionError && <p className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400">{actionError}</p>}

              {tab === 'prizes' && (
                <div className="space-y-4">
                  {draft.map((prize) => {
                    const chance = ((Math.max(0, prize.weight) / totalWeight) * 100).toFixed(1)
                    return (
                      <div key={prize.id} className="flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-800 p-3">
                        <span className="h-6 w-6 shrink-0 rounded-full" style={{ background: prize.color }} aria-hidden />
                        <input value={prize.label} onChange={(e) => updateDraft(prize.id, { label: e.target.value })} className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-400" aria-label="Название приза" />
                        <label className="flex shrink-0 items-center gap-1 text-xs text-slate-400">Шанс<input type="number" min={1} max={1000} value={prize.weight} onChange={(e) => updateDraft(prize.id, { weight: Math.max(1, parseInt(e.target.value, 10) || 1) })} className="w-16 rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-400" aria-label="Вес приза" /></label>
                        <span className="w-14 shrink-0 text-right text-xs text-cyan-300">{chance}%</span>
                        <button onClick={() => setDraft((current) => current.filter((item) => item.id !== prize.id))} disabled={draft.length <= 2} className="shrink-0 rounded-md px-2 py-1 text-red-400 transition hover:bg-slate-700 disabled:opacity-30" aria-label="Удалить приз">✕</button>
                      </div>
                    )
                  })}
                  <div className="flex items-center gap-3 rounded-lg border border-dashed border-slate-600 p-3">
                    <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Новый приз" className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-400" />
                    <input type="number" value={newPoints} onChange={(e) => setNewPoints(e.target.value)} placeholder="Бонусы" className="w-20 rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-sm text-slate-100 outline-none focus:border-cyan-400" aria-label="Бонусы приза" />
                    <button onClick={addPrize} className="shrink-0 rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 transition hover:bg-slate-800">Добавить</button>
                  </div>
                  <button disabled={busy} onClick={save} className="w-full rounded-md bg-cyan-500 px-4 py-2 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50">{busy ? 'Сохраняем…' : 'Сохранить призы'}</button>
                </div>
              )}

              {tab === 'participants' && (
                <div className="space-y-4">
                  {selectedPhone === null ? (
                    participants.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Участников пока нет — после прокрутов они появятся здесь</p> : (
                      <div className="overflow-x-auto rounded-lg border border-slate-700">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-slate-800 text-slate-300"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Участник</th><th className="px-3 py-2">Телефон</th><th className="px-3 py-2 text-right">Прокруты</th><th className="px-3 py-2 text-right">Бонусы</th><th className="px-3 py-2"></th></tr></thead>
                          <tbody className="divide-y divide-slate-800 text-slate-300">
                            {participants.map((row, i) => (
                              <tr key={row.phone}>
                                <td className="px-3 py-2 text-slate-400">{i + 1}</td><td className="px-3 py-2">{row.firstName} {row.lastName}</td><td className="px-3 py-2 text-slate-400">{maskPhone(row.phone)}</td><td className="px-3 py-2 text-right">{row.spins}</td><td className="px-3 py-2 text-right text-cyan-300">{row.totalPoints}</td>
                                <td className="px-3 py-2 text-right"><button onClick={() => setSelectedPhone(row.phone)} className="rounded-md border border-slate-600 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800">Начисления</button></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )
                  ) : (
                    <>
                      <button onClick={() => { setSelectedPhone(null); setEditingId(null); setDeletingId(null) }} className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 transition hover:bg-slate-800">← Все участники</button>
                      {selected && <div className="rounded-lg border border-slate-700 bg-slate-800 p-4"><p className="text-base font-bold text-slate-100">{selected.firstName} {selected.lastName}</p><p className="text-sm text-slate-400">{maskPhone(selected.phone)}</p><p className="mt-2 text-sm text-slate-300">Прокрутов: <b>{selected.spins}</b> · Всего начислено: <b className="text-cyan-300">{selected.totalPoints} бонусов</b></p></div>}
                      {participantSpins.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">У участника нет прокрутов</p> : spinsTable(participantSpins)}
                    </>
                  )}
                </div>
              )}

              {tab === 'history' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-400">Всего прокрутов: {spins.length}</p>
                    {!confirmReset ? (
                      <button onClick={() => setConfirmReset(true)} disabled={spins.length === 0} className="rounded-md border border-red-500/50 px-3 py-1.5 text-sm text-red-400 transition hover:bg-red-500/10 disabled:opacity-30">Сбросить историю и рейтинг</button>
                    ) : (
                      <div className="flex gap-2"><button disabled={busy} onClick={resetAll} className="rounded-md bg-red-500 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-red-400 disabled:opacity-40">Подтвердить сброс</button><button disabled={busy} onClick={() => setConfirmReset(false)} className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 transition hover:bg-slate-800">Отмена</button></div>
                    )}
                  </div>
                  {spins.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Прокрутов пока не было</p> : spinsTable(spins, 50)}
                </div>
              )}

              {tab === 'cloud' && (
                <div className="rounded-lg border border-lime-500/30 bg-lime-500/5 p-4">
                  <p className="text-sm font-semibold text-lime-300">Защищённое хранение подключено</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">Прокруты, призы и изменения сохраняются в Cloudflare D1. GitHub-токен больше не нужен. Полная история доступна только после входа администратора; публичная страница получает рейтинг без полных телефонов и списка призов по каждому человеку.</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
