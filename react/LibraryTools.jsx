import React, { useState, useEffect, useRef } from 'react'
import { today, tmdb, hasKey, backup } from './tracker'
import { Sync, usePair } from './Sync'

const dateLabel = (d) => (d ? d.split('-').reverse().join('.') : 'Без даты')
function History({ items }) {
  const [period, choose] = useState('month'),
    [month, pick] = useState(today().slice(0, 7))
  const watched = items
    .filter((i) => i.watched)
    .sort((a, b) => (b.watchedAt || '').localeCompare(a.watchedAt || ''))
  const prefix = period === 'month' ? month : period === 'year' ? month.slice(0, 4) : ''
  const rows = watched.filter((i) => !prefix || i.watchedAt?.startsWith(prefix))
  const series = rows.filter((i) => i.isSeries).length
  const minutes = rows.reduce((s, i) => s + Number(i.duration || 0), 0)
  const years = [
    ...new Set([
      today().slice(0, 4),
      month.slice(0, 4),
      ...watched.map((i) => i.watchedAt?.slice(0, 4)).filter(Boolean),
    ]),
  ]
    .sort()
    .reverse()
  return (
    <>
      <div className="bg-toggle">
        {['month', 'year', 'all'].map((v, k) => (
          <button key={v} className={period === v ? 'active' : ''} onClick={() => choose(v)}>
            {['Месяц', 'Год', 'Всё время'][k]}
          </button>
        ))}
      </div>
      {period === 'month' && (
        <input
          type="month"
          aria-label="Месяц"
          value={month}
          onChange={(e) => {
            if (e.target.value) pick(e.target.value)
          }}
        />
      )}
      {period === 'year' && (
        <select
          aria-label="Год"
          value={prefix}
          onChange={(e) => pick(e.target.value + month.slice(4))}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      )}
      <div className="numbers">
        {[
          ['Фильмы', rows.length - series],
          ['Сериалы', series],
          ['Время', Math.floor(minutes / 60) + ' ч ' + (minutes % 60) + ' мин'],
        ].map(([k, v]) => (
          <div key={k}>
            <b>{v}</b>
            {k}
          </div>
        ))}
      </div>
      {watched.some((i) => !i.watchedAt) && (
        <small>Записи без даты есть в разделе «Всё время». Дату можно указать в карточке.</small>
      )}
      {!rows.length && <p>За этот период нет просмотров.</p>}
      {rows.map((i) => (
        <div className="journal" key={i.id}>
          <div>
            {i.title}
            <small>
              {i.category}
              {i.rating ? ' · ⭐ ' + i.rating : ''}
            </small>
          </div>
          <time>{dateLabel(i.watchedAt)}</time>
        </div>
      ))}
    </>
  )
}
function useEpisodes(items, retry, say) {
  const tracked = items.filter((i) => i.isSeries && i.notify)
  const [list, update] = useState([]),
    [count, bump] = useState(0),
    [status, statusSet] = useState('')
  const identity = JSON.stringify(tracked.map((i) => [i.id, i.tvId, i.title, i.season, i.episode]))
  useEffect(() => {
    let active = true,
      busy = false,
      last = 0
    async function check() {
      if (!tracked.length) {
        update([])
        statusSet('')
        return
      }
      if (!hasKey()) {
        update([])
        statusSet('Для проверки укажите ключ TMDB в настройках.')
        return
      }
      if (busy || Date.now() - last < 900000) return
      busy = true
      last = Date.now()
      statusSet('Проверяем расписание…')
      const results = [],
        fresh = []
      for (const i of tracked) {
        if (!active) return
        try {
          const id =
            i.tvId || (await tmdb('search/tv', i.title.split('(')[0].trim())).results[0]?.id
          if (!id) throw Error('Сериал не найден')
          const tv = await tmdb('tv/' + id)
          if (!active) return
          const ep = tv.last_episode_to_air,
            next = tv.next_episode_to_air
          const label = (e) =>
            'S' + e.season_number + ' E' + e.episode_number + ' · ' + dateLabel(e.air_date)
          const newer =
            ep &&
            (ep.season_number > Number(i.season || 1) ||
              (ep.season_number === Number(i.season || 1) &&
                ep.episode_number > Number(i.episode || 0)))
          const text = newer ? 'Вышла серия ' + label(ep) : 'Нет новых серий'
          results.push({
            id: i.id,
            title: i.title,
            text,
            next: next ? 'Следующая: ' + label(next) : '',
          })
          if (newer) {
            const key = 'episodeSeen:' + i.id,
              code = id + '-' + ep.id
            if (localStorage.getItem(key) !== code) {
              localStorage.setItem(key, code)
              fresh.push(i.title + ' · ' + text)
            }
          }
        } catch (e) {
          results.push({ id: i.id, title: i.title, text: e.message })
        }
      }
      if (!active) return
      busy = false
      update(results)
      statusSet('')
      if (fresh.length) {
        const text = fresh.length === 1 ? fresh[0] : 'Новые серии: ' + fresh.length
        say(text, '🔔')
        if (window.Notification?.permission === 'granted' && localStorage.episodeDesktop === 'on') {
          try {
            new Notification('Мой Трекер', { body: text })
          } catch {}
        }
      }
    }
    check()
    const timer = setInterval(check, 3600000)
    const visible = () => {
      if (!document.hidden) check()
    }
    document.addEventListener('visibilitychange', visible)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [identity, count, retry])
  return { list, status, refresh: () => bump((n) => n + 1) }
}
function Alerts({ alerts }) {
  const [enabled, enable] = useState(
    () => localStorage.episodeDesktop === 'on' && window.Notification?.permission === 'granted',
  )
  const [error, warn] = useState('')
  async function toggle() {
    if (!enabled && (await Notification.requestPermission()) !== 'granted')
      return warn('Уведомления браузера недоступны. Сообщения на сайте продолжат работать.')
    localStorage.episodeDesktop = enabled ? 'off' : 'on'
    enable(!enabled)
    warn('')
  }
  return (
    <>
      <p>
        Откройте ▼ у сериала и включите «Уведомлять о сериях». Трекер проверит TMDB при открытии
        сайта и затем каждый час, пока вкладка открыта.
      </p>
      <button className="data-btn" onClick={alerts.refresh}>
        Проверить сейчас
      </button>
      {window.Notification && (
        <button className="data-btn" onClick={toggle}>
          {enabled ? 'Отключить' : 'Включить'} уведомления браузера
        </button>
      )}
      {error && <small>{error}</small>}
      {alerts.status ? (
        <p>{alerts.status}</p>
      ) : alerts.list.length === 0 ? (
        <p>Нет подписок на сериалы.</p>
      ) : (
        alerts.list.map((i) => (
          <div className="journal" key={i.id}>
            <div>
              {i.title}
              <small>{i.text}</small>
              <small>{i.next}</small>
            </div>
          </div>
        ))
      )}
    </>
  )
}
export function LibraryTools({ tool, openTool, data, set, say, retry }) {
  const dialog = useRef()
  const items = data.categories.flatMap((c) => c.items.map((i) => ({ ...i, category: c.name })))
  const alerts = useEpisodes(items, retry, say)
  const pair = usePair(data, set, say)
  useEffect(() => {
    if (tool) dialog.current.showModal()
  }, [tool])
  if (!tool) return null
  const close = () => openTool('')
  return (
    <dialog
      className="library-tool"
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <section>
        <header>
          <h2>{tool}</h2>
          <button className="data-btn" aria-label="Закрыть" onClick={close}>
            ✕
          </button>
        </header>
        {tool === 'Синхронизация' ? (
          <Sync pair={pair} restore={() => backup(JSON.parse(localStorage.beforeSync))} />
        ) : tool === 'Новые серии' ? (
          <Alerts alerts={alerts} />
        ) : (
          <History items={items} />
        )}
      </section>
    </dialog>
  )
}
