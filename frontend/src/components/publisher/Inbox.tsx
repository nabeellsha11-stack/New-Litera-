import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { useT } from '../../i18n'
import { api } from '../../lib/api'
import { Link } from '../../lib/router'
import { formatDate } from '../../lib/submissions'
import { usePaging } from '../../hooks/usePaging'
import { Paging } from '../Paging'
import { SkeletonRows } from '../Skeleton'
import { WriterShell } from '../writer/WriterShell'
import '../../site.css'

interface Message {
  _id: string
  name: string
  email: string
  topic: 'umum' | 'pembaca' | 'penulis' | 'teknis'
  text: string
  read: boolean
  createdAt: string
}

type State = { status: 'loading' } | { status: 'ready'; list: Message[] } | { status: 'error'; message: string }

/** The publisher's inbox: messages sent from the Kontak page. */
export function Inbox() {
  const t = useT()
  const auth = useAuth()
  const isPublisher = auth.status === 'ready' && auth.user?.role === 'publisher'
  const [state, setState] = useState<State>({ status: 'loading' })
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)

  useEffect(() => {
    document.title = t('ib.docTitle')
  }, [t])

  useEffect(() => {
    if (!isPublisher) return
    let active = true
    void api<Message[]>('GET', '/api/contact').then((result) => {
      if (!active) return
      setState(result.ok ? { status: 'ready', list: result.data } : { status: 'error', message: result.message })
    })
    return () => {
      active = false
    }
  }, [isPublisher])

  const change = (fn: (list: Message[]) => Message[]) =>
    setState((current) => (current.status === 'ready' ? { status: 'ready', list: fn(current.list) } : current))

  const mark = async (item: Message) => {
    setError('')
    const result = await api<Message>('POST', `/api/contact/${item._id}/read`, { read: !item.read })
    if (!result.ok) return setError(result.message)
    change((list) => list.map((entry) => (entry._id === item._id ? { ...entry, read: result.data.read } : entry)))
  }

  const remove = async (item: Message) => {
    setError('')
    setConfirming(null)
    const result = await api<{ ok: true }>('DELETE', `/api/contact/${item._id}`)
    if (!result.ok) return setError(result.message)
    change((list) => list.filter((entry) => entry._id !== item._id))
  }

  const unread = state.status === 'ready' ? state.list.filter((item) => !item.read).length : 0
  const paging = usePaging(state.status === 'ready' ? state.list.length : 0)

  return (
    <WriterShell role="publisher">
      <p className="writer__kind">
        <Link to="/penerbit" className="writer__link">
          {t('rv.back')}
        </Link>
      </p>
      <h1>{t('ib.title')}</h1>
      <p className="writer__lead">{t('ib.lead')}{state.status === 'ready' && ` ${t('ib.unread', { n: unread })}`}</p>

      {state.status === 'loading' && <SkeletonRows count={4} />}
      {state.status === 'error' && <p className="writer__error" role="alert">{state.message}</p>}
      {error && <p className="writer__error" role="alert">{error}</p>}
      {state.status === 'ready' && state.list.length === 0 && <p className="writer__empty">{t('ib.empty')}</p>}

      {state.status === 'ready' && state.list.length > 0 && (
        <ul className="inbox" id="daftar">
          {paging.slice(state.list).map((item) => (
            <li key={item._id} data-unread={!item.read || undefined}>
              <p className="inbox__meta">
                <strong>{item.name}</strong> · <a href={`mailto:${item.email}`}>{item.email}</a> · {t(`topic.${item.topic}`)} · {formatDate(item.createdAt)}
              </p>
              <p className="inbox__text">{item.text}</p>
              <div className="writer__actions">
                <button type="button" className="writer__link" onClick={() => void mark(item)}>
                  {item.read ? t('ib.markUnread') : t('ib.markRead')}
                </button>
                {confirming === item._id ? (
                  <span className="writer__confirm" role="alertdialog" aria-label={t('ib.deleteAria')}>
                    <span>{t('ib.deleteAsk')}</span>
                    <button type="button" className="writer__link" onClick={() => void remove(item)}>
                      {t('common.yesDelete')}
                    </button>
                    <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(null)}>
                      {t('common.cancel')}
                    </button>
                  </span>
                ) : (
                  <button type="button" className="writer__link writer__link--quiet" onClick={() => setConfirming(item._id)}>
                    {t('common.delete')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {state.status === 'ready' && <Paging page={paging.page} pages={paging.pages} per={paging.per} total={state.list.length} onPage={paging.setPage} onPer={paging.setPer} noun={t('noun.messages')} anchor="daftar" />}
    </WriterShell>
  )
}
