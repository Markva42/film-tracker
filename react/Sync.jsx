import React, { useState, useRef, useEffect } from 'react'
import { normalize } from './tracker'
import './peerjs.min.js'

function snapshot(data) {
  return JSON.stringify(
    normalize(data).categories.map((c) => ({
      ...c,
      items: c.items.map((i) => ({ ...i, settingsOpen: false })),
    })),
  )
}
export function usePair(data, set, say) {
  const ref = useRef(null),
    latest = useRef(data)
  latest.current = data
  const [ui, show] = useState({})
  function stop(message = 'Соединение закрыто') {
    const s = ref.current
    ref.current = null
    if (s) {
      clearTimeout(s.timeout)
      clearTimeout(s.timer)
      s.peer.destroy()
    }
    show({ message })
  }
  useEffect(
    () => () => {
      const s = ref.current
      ref.current = null
      if (s) {
        clearTimeout(s.timer)
        clearTimeout(s.timeout)
        s.peer.destroy()
      }
    },
    [],
  )
  function fail(msg) {
    stop(msg)
    say(msg, '⚠️')
  }
  function apply(s, raw) {
    const d = latest.current
    const next = normalize({ ...d, categories: JSON.parse(raw) })
    const open = new Set(
      d.categories.flatMap((c) => c.items.filter((i) => i.settingsOpen).map((i) => i.id)),
    )
    next.categories.forEach((c) => c.items.forEach((i) => (i.settingsOpen = open.has(i.id))))
    localStorage.setItem('mcuTrackerV4', JSON.stringify(next))
    s.last = snapshot(next)
    latest.current = next
    set(next)
  }
  function ready(s) {
    clearTimeout(s.timeout)
    s.live = true
    show({ live: true, message: 'Устройства подключены. Изменения передаются в обе стороны.' })
    say('Синхронизация включена', '🔄')
  }
  function start(code = '') {
    stop('')
    const id = crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 12)
    const peer = new window.Peer('film-tracker-' + id, { secure: true })
    const s = { peer, host: !code, rev: 0 }
    ref.current = s
    const current = () => ref.current === s
    function lost() {
      if (current()) fail('Связь прервана. Подключите устройства заново.')
    }
    s.timeout = setTimeout(() => {
      if (current()) fail('Время подключения истекло')
    }, 180000)
    show({ busy: true, message: 'Подключение…' })
    peer.on('error', lost)
    peer.on('open', () => {
      if (!current()) return
      if (code) attach(peer.connect('film-tracker-' + code, { reliable: true }))
      else
        show({
          busy: true,
          code: id,
          message: 'Введите код на втором устройстве в течение трёх минут.',
        })
    })
    peer.on('connection', (c) => {
      if (!current() || code || s.conn) c.close()
      else attach(c)
    })
    function attach(c) {
      s.conn = c
      c.on('error', lost)
      c.on('close', lost)
      c.on('open', () => {
        if (!current()) return
        const pin = (s.host ? c.peer : peer.id).slice(-5)
        if (s.host)
          show({
            busy: true,
            message: 'Сверьте цифры со вторым устройством: ' + pin,
            button: 'Цифры совпадают · отправить',
            accept: () => {
              if (!current()) return
              s.last = snapshot(latest.current)
              s.sent = true
              c.send({ kind: 'init', raw: s.last })
              show({ busy: true, message: 'Подтвердите замену на втором устройстве.' })
            },
          })
        else show({ busy: true, message: 'Покажите эти цифры на первом устройстве: ' + pin })
      })
      c.on('data', (m) => {
        if (!current()) return
        try {
          if (!s.host && !s.live && m.kind === 'init') {
            const cats = normalize({ categories: JSON.parse(m.raw) }).categories
            show({
              busy: true,
              message:
                'Получено записей: ' +
                cats.reduce((a, c) => a + c.items.length, 0) +
                '. Заменить местную коллекцию? Сохраним её копию на этом устройстве.',
              button: 'Заменить и подключить',
              accept: () => {
                if (!current()) return
                try {
                  localStorage.setItem('beforeSync', JSON.stringify(latest.current))
                  apply(s, m.raw)
                  c.send({ kind: 'ok' })
                  ready(s)
                } catch {
                  fail('Не удалось сохранить копию. Проверьте свободное место.')
                }
              },
            })
          } else if (s.host && s.sent && !s.live && m.kind === 'ok') {
            ready(s)
            flush(s)
          } else if (s.live && m.kind === 'change') {
            if (m.rev !== s.rev || snapshot(latest.current) !== s.last)
              return fail(
                'Две одновременные правки. Синхронизация остановлена, проверьте обе копии.',
              )
            s.rev++
            apply(s, m.raw)
          }
        } catch {
          fail('Не удалось применить данные со второго устройства')
        }
      })
    }
  }
  function flush(s) {
    if (ref.current !== s || !s.live) return
    const raw = snapshot(latest.current)
    if (raw !== s.last) {
      s.conn.send({ kind: 'change', rev: s.rev++, raw })
      s.last = raw
    }
  }
  useEffect(() => {
    const s = ref.current
    if (s?.live) {
      clearTimeout(s.timer)
      s.timer = setTimeout(() => flush(s), 350)
    }
  }, [data])
  return { ui, start, stop }
}
export function Sync({ pair, restore }) {
  const [code, input] = useState('')
  const { ui, start, stop } = pair
  return (
    <>
      <p>
        Откройте трекер на обоих устройствах. На первом выберите основную коллекцию для отправки. На
        втором введите код. Перед передачей сверьте цифры.
      </p>
      <p>
        После подтверждения коллекции обновляются в обе стороны, пока обе страницы открыты и
        подключены. Ключ TMDB и оформление остаются на устройстве. Для соединения используется
        PeerJS.
      </p>
      {ui.message && <p role="status">{ui.message}</p>}
      {ui.code && <strong className="pair-code">{ui.code.match(/.{1,4}/g).join(' ')}</strong>}
      {ui.accept && (
        <button className="data-btn accent" onClick={ui.accept}>
          {ui.button}
        </button>
      )}
      {ui.live || ui.busy ? (
        <button className="data-btn" onClick={() => stop()}>
          Отключить
        </button>
      ) : (
        <>
          <button className="data-btn accent" onClick={() => start()}>
            Создать код на первом устройстве
          </button>
          <form
            className="pair-form"
            onSubmit={(e) => {
              e.preventDefault()
              start(code)
            }}
          >
            <input
              placeholder="Код первого устройства"
              inputMode="numeric"
              required
              minLength={10}
              value={code}
              onChange={(e) => input(e.target.value.replace(/\D/g, '').slice(0, 12))}
            />
            <button className="data-btn" disabled={code.length < 10}>
              Подключить
            </button>
          </form>
          {localStorage.beforeSync && (
            <button className="data-btn" onClick={restore}>
              Скачать копию до синхронизации
            </button>
          )}
        </>
      )}
    </>
  )
}
