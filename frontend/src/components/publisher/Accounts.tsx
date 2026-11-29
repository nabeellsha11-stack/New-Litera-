import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useListQuery, usePagedList } from '../../hooks/usePagedList'
import { useT, type Key } from '../../i18n'
import { api } from '../../lib/api'
import { formatDate } from '../../lib/submissions'
import { Paging } from '../Paging'
import { SearchBox } from '../SearchBox'
import { SkeletonRows } from '../Skeleton'
import { WriterShell } from '../writer/WriterShell'

type Role = 'reader' | 'writer' | 'publisher'
const ROLES: Role[] = ['reader', 'writer', 'publisher']

interface Account {
  id: string
  name: string
  email: string
  role: Role
  createdAt: string | null
  google: boolean
  notifyEmail: boolean
  lastLoginAt: string | null
  manuscripts: number
}
type Counts = { counts: Record<Role, number> }

const TABS: { key: '' | Role; label: Key }[] = [
  { key: '', label: 'cat.all' },
  { key: 'reader', label: 'acc.readers' },
  { key: 'writer', label: 'acc.writers' },
  { key: 'publisher', label: 'acc.publishers' },
]

interface Form {
  name: string
  email: string
  role: Role
  password: string
}
const blank: Form = { name: '', email: '', role: 'reader', password: '' }

/**
 * The publisher's view of the accounts: who signed up (readers, writers and publishers), a search by name or email, a filter by kind
 * of account, pages, and a way to add, change and delete an account. The server refuses the dangerous things (deleting yourself or
 * the last publisher), and says why.
 */
export function Accounts() {
  const t = useT()
  const auth = useAuth()
  const me = auth.status === 'ready' ? auth.user : null
  const isPublisher = me?.role === 'publisher'
  const [query, setQuery] = useListQuery({ jenis: '', cari: '' })
  const role = (ROLES as string[]).includes(query.jenis) ? (query.jenis as Role) : ''
  const list = usePagedList<Account, Counts>(isPublisher ? '/api/users' : null, { role, q: query.cari })
  const counts = list.extra?.counts
  const all = counts ? counts.reader + counts.writer + counts.publisher : null

  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [form, setForm] = useState<Form>(blank)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    document.title = t('acc.docTitle')
  }, [t])

  const open = (account: Account | null) => {
    setError('')
    setNotice('')
    setConfirming(null)
    if (account) {
      setAdding(false)
      setEditing(account.id)
      setForm({ name: account.name, email: account.email, role: account.role, password: '' })
    } else {
      setEditing(null)
      setAdding(true)
      setForm(blank)
    }
  }
  const close = () => {
    setAdding(false)
    setEditing(null)
  }

  /** Sends the form: a new account (no id) or a change to one. */
  const save = async (event: FormEvent, id: string | null) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const body = { name: form.name, email: form.email, role: form.role, ...(form.password ? { password: form.password } : {}) }
    const result = id ? await api<Account>('PUT', `/api/users/${id}`, body) : await api<Account>('POST', '/api/users', form)
    setBusy(false)
    if (!result.ok) return setError(result.message)
    close()
    setNotice(t(id ? 'acc.saved' : 'acc.created'))
    list.reload()
  }

  const remove = async (account: Account) => {
    setConfirming(null)
    setError('')
    const result = await api<{ ok: true; manuscriptsRemoved: number }>('DELETE', `/api/users/${account.id}`)
    if (!result.ok) return setError(result.message)
    setNotice(result.data.manuscriptsRemoved > 0 ? t('acc.deletedWith', { n: result.data.manuscriptsRemoved }) : t('acc.deleted'))
    list.reload()
  }

  const fields = (id: string | null) => (
    <form className="accounts__form" onSubmit={(event) => void save(event, id)}>
      <label>
        {t('auth.name')}
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} required />
      </label>
      <label>
        {t('common.email')}
        <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={120} required />
      </label>
      <label>
        {t('acc.role')}
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} disabled={id !== null && id === me?.id}>
          {ROLES.map((item) => (
            <option key={item} value={item}>
              {t(`role.${item}`)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {id ? t('acc.newPassword') : t('auth.password')}
        <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={8} maxLength={128} autoComplete="new-password" required={!id} />
        <small>{id ? t('acc.newPasswordHint') : t('acc.passwordHint')}</small>
      </label>
      {error && (
        <p className="writer__error" role="alert">
          {error}
        </p>
      )}
      <div className="writer__actions">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? t('common.wait') : id ? t('common.save') : t('auth.create')}
        </button>
        <button type="button" className="writer__link writer__link--quiet" onClick={close}>
          {t('common.cancel')}
        </button>
      </div>
    </form>
  )

  return (
    <WriterShell role="publisher">
      <div className="writer__head">
        <div>
          <p className="writer__kind">{t('rl.kind')}</p>
          <h1>{t('acc.title')}</h1>
        </div>
        <button type="button" className="btn" onClick={() => open(null)}>
          {t('acc.add')}
        </button>
      </div>
      <p className="writer__lead">{t('acc.lead')}</p>

      {adding && <div className="accounts__new">{fields(null)}</div>}
      {notice && (
        <p className="writer__notice" role="status">
          {notice}
        </p>
      )}
      {error && !adding && editing === null && (
        <p className="writer__error" role="alert">
          {error}
        </p>
      )}

      <div className="auth__tabs writer__tabs" role="group" aria-label={t('acc.groupAria')}>
        {TABS.map((tab) => (
          <button
            key={tab.key || 'all'}
            type="button"
            aria-pressed={role === tab.key}
            onClick={() => {
              setQuery({ jenis: tab.key })
              list.first()
            }}
          >
            {t(tab.label)} ({(tab.key === '' ? all : counts?.[tab.key]) ?? '–'})
          </button>
        ))}
      </div>
      <SearchBox value={query.cari} onChange={(cari) => { setQuery({ cari }); list.first() }} label={t('acc.search')} />

      {list.status === 'loading' && list.items.length === 0 && <SkeletonRows count={5} />}
      {list.status === 'error' && <p className="writer__error" role="alert">{list.error}</p>}
      {list.status === 'ready' && list.items.length === 0 && <p className="writer__empty">{t('acc.empty')}</p>}

      {list.items.length > 0 && (
        <ul className="writer__list accounts" id="daftar" aria-busy={list.status === 'loading'}>
          {list.items.map((account) => {
            const self = account.id === me?.id
            return (
              <li key={account.id} className="accounts__row">
                <div className="accounts__head">
                  <span className="accounts__who">
                    <span className="writer__title">
                      {account.name}
                      {self && <small> ({t('acc.you')})</small>}
                    </span>
                    <span className="writer__meta">{account.email}</span>
                    <span className="writer__meta">
                      {account.createdAt && `${t('acc.joined', { date: formatDate(account.createdAt) })} · `}
                      {account.lastLoginAt ? t('acc.lastLogin', { date: formatDate(account.lastLoginAt) }) : t('acc.noLogin')}
                      {account.role === 'writer' && ` · ${account.manuscripts === 1 ? t('acc.manuscriptsOne') : t('acc.manuscripts', { n: account.manuscripts })}`}
                      {account.google && ` · ${t('acc.google')}`}
                      {!account.notifyEmail && account.role !== 'reader' && ` · ${t('acc.emailsOff')}`}
                    </span>
                  </span>
                  <span className={`writer__chip writer__chip--${account.role}`}>{t(`role.${account.role}`)}</span>
                </div>
                {editing === account.id ? (
                  fields(account.id)
                ) : (
                  <div className="writer__actions">
                    <button type="button" className="writer__link" onClick={() => open(account)}>
                      {t('acc.edit')}
                    </button>
                    {!self &&
                      (confirming === account.id ? (
                        <span className="writer__confirm" role="alertdialog" aria-label={t('acc.deleteAria')}>
                          <span>{t('acc.deleteAsk', { name: account.name })}</span>
                          <button type="button" className="writer__link" onClick={() => void remove(account)}>
                            {t('common.yesDelete')}
                          </button>
                          <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                            {t('common.cancel')}
                          </button>
                        </span>
                      ) : (
                        <button type="button" className="writer__link writer__link--quiet" onClick={() => { setConfirming(account.id); setError(''); setNotice('') }}>
                          {t('common.delete')}
                        </button>
                      ))}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {list.status !== 'error' && <Paging page={list.page} pages={list.pages} per={list.per} total={list.total} onPage={list.setPage} onPer={list.setPer} noun={t('noun.accounts')} anchor="daftar" />}
    </WriterShell>
  )
}
