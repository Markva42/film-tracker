import React, { useState, useEffect } from 'react'
import { tmdb, lookup, url, limit, today, hasKey } from './tracker'

export function Highlight({ title, q }) {
  if (!q) return title
  const chunks = [],
    lower = title.toLowerCase()
  let start = 0,
    index
  while ((index = lower.indexOf(q, start)) >= 0) {
    chunks.push(
      title.slice(start, index),
      <span key={index} className="highlight">
        {title.slice(index, index + q.length)}
      </span>,
    )
    start = index + q.length
  }
  return [...chunks, title.slice(start)]
}
function Toggle({ label, value, change, cls }) {
  return (
    <label className="toggle-switch-row">
      {label}
      <span className="switch">
        <input
          aria-label={label}
          type="checkbox"
          checked={value}
          className={cls}
          onChange={(e) => change(e.target.checked)}
        />
        <span className="slider" />
      </span>
    </label>
  )
}
function Episodes({ i, patch, say }) {
  const [tv, setTv] = useState(null),
    [eps, setEps] = useState([]),
    [busy, setBusy] = useState(false)
  const season = Number(i.season) || 1
  useEffect(() => {
    let active = true
    setEps([])
    if (tv)
      tmdb('tv/' + tv.id + '/season/' + season)
        .then((r) => {
          if (active) setEps(r.episodes || [])
        })
        .catch((e) => {
          if (active) say(e.message)
        })
    return () => {
      active = false
    }
  }, [tv, season])
  async function find() {
    if (tv) return setTv(null)
    setBusy(true)
    try {
      const r = (await tmdb('search/tv', i.title.split('(')[0].trim())).results[0]
      if (!r) throw Error('Сериал не найден')
      const info = await tmdb('tv/' + r.id)
      info.seasons = info.seasons.filter((s) => s.season_number > 0)
      if (!info.seasons.length) throw Error('Нет доступных сезонов')
      setTv(info)
      patch({ tvId: r.id })
      say('Сезоны загружены')
    } catch (e) {
      say(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="inputs-row series-inputs">
        {['season', 'episode'].map((k, n) => {
          const label = n ? 'Серия' : 'Сезон',
            options = n ? eps : tv?.seasons
          const props = {
            className: k + '-input',
            value: i[k],
            onChange: (e) =>
              patch({
                [k]: limit(e.target.value, n ? 99999 : 9999) || '',
                ...(!n && tv ? { episode: '' } : {}),
              }),
          }
          return (
            <div className="input-group" key={k}>
              <label>{label}</label>
              {options?.length ? (
                <select {...props}>
                  <option value="">Выбрать</option>
                  {options.map((o) => (
                    <option key={o.id} value={o[k + '_number']}>
                      {o[k + '_number']}. {o.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input type="number" min="1" {...props} />
              )}
            </div>
          )
        })}
      </div>
      <button className="fetch-episodes-btn" disabled={busy} onClick={find}>
        {busy ? 'Загрузка…' : tv ? 'Ввести вручную' : '🔄 Подтянуть серии из сети'}
      </button>
    </>
  )
}
function Details({ i, patch, remove, say, copy }) {
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState(i.title)
  async function find() {
    setBusy(true)
    try {
      const r = await lookup(i)
      patch(r, i.title)
      say('Постер найден', '🖼️')
    } catch (e) {
      say(e.message, '⚠️')
    } finally {
      setBusy(false)
    }
  }
  function number(k, label, max) {
    return (
      <div className="input-group">
        <label>{label}</label>
        <input
          type="number"
          min="0"
          max={max}
          className={k + '-input'}
          value={i[k]}
          onChange={(e) =>
            patch({
              [k]: e.target.value === '' ? '' : limit(e.target.value, max),
              ...(k === 'rating' ? { needsRating: !Number(e.target.value) } : {}),
            })
          }
          onBlur={() => {
            if (i[k] === '') patch({ [k]: 0 })
          }}
        />
      </div>
    )
  }
  return (
    <div className="details show">
      <div className="status-text" style={{ color: i.watched ? '#4caf50' : '#888' }}>
        {i.watched ? 'Просмотрено' : 'Не просмотрено'}
      </div>
      <Toggle
        cls="is-series-input"
        label="Это сериал?"
        value={i.isSeries}
        change={(isSeries) => patch({ isSeries })}
      />
      <Toggle
        cls="watching-input"
        label="Смотрю сейчас"
        value={!!i.watching && !i.watched}
        change={(watching) =>
          patch({ watching, ...(watching ? { watched: false, watchedAt: '' } : {}) })
        }
      />
      {i.watched && (
        <label className="toggle-switch-row">
          Дата просмотра
          <input
            className="view-date"
            type="date"
            max={today()}
            value={i.watchedAt || ''}
            onChange={(e) => {
              if (e.target.value <= today()) patch({ watchedAt: e.target.value })
            }}
          />
        </label>
      )}
      {i.isSeries && (
        <Toggle
          cls="episode-alert"
          label="Уведомлять о сериях"
          value={!!i.notify}
          change={(notify) => {
            patch({ notify })
            if (notify && !hasKey()) say('Для уведомлений укажите ключ TMDB в настройках', '🔔')
          }}
        />
      )}
      <div className="input-group full-width">
        <label>Название</label>
        <input
          type="text"
          className="title-input"
          value={name}
          onChange={(e) => {
            const title = e.target.value
            setName(title)
            if (title.trim()) patch({ title: title.trim() })
          }}
          onBlur={() => setName(i.title)}
        />
      </div>
      {i.isSeries && <Episodes key={i.title} {...{ i, patch, say }} />}
      <div className="inputs-row">
        {number('rating', 'Оценка (1-10)', 10)}
        {number('duration', 'Длительность (мин)', 999999)}
      </div>
      <div className="input-group full-width">
        <label>Заметка</label>
        <textarea
          className="note-input"
          value={i.note}
          onChange={(e) => patch({ note: e.target.value })}
        />
      </div>
      <div className="input-group full-width">
        <label>Ссылка на картинку</label>
        <input
          type="text"
          className="image-input"
          value={i.imageUrl}
          onChange={(e) => patch({ imageUrl: e.target.value.trim() })}
        />
        <button disabled={busy} className="fetch-poster-btn" onClick={find}>
          {busy ? 'Поиск…' : '🔍 Найти постер'}
        </button>
      </div>
      <div className="input-group full-width">
        <label>Ссылка на фильм</label>
        <div className="linkrow">
          <input
            type="text"
            className="link-input"
            value={i.link}
            onChange={(e) => patch({ link: e.target.value.trim() })}
          />
          <button className="copy-link-btn" onClick={() => copy(i.link, 'Ссылка')}>
            📋
          </button>
        </div>
      </div>
      <div className="input-group full-width">
        <label>Смещение фото</label>
        <input
          type="range"
          min="0"
          max="100"
          className="pos-input"
          value={i.imgPos}
          onChange={(e) => patch({ imgPos: +e.target.value })}
        />
      </div>
      <button className="delete-btn" onClick={remove}>
        Удалить
      </button>
    </div>
  )
}
function Stars({ i, patch, say }) {
  const [choice, choose] = useState(0)
  const [hover, preview] = useState(0)
  const value = hover || choice
  return (
    <div className="star-picker">
      <div className="rating-caption">
        <span>Ваша оценка</span>
        <strong>{value || '—'} / 10</strong>
      </div>
      <div
        className="star-line"
        role="group"
        aria-label={'Оценить ' + i.title}
        onMouseLeave={() => preview(0)}
      >
        {Array.from({ length: 10 }, (_, idx) => {
          const n = idx + 1
          return (
            <button
              type="button"
              key={n}
              aria-label={n + ' из 10'}
              aria-pressed={n === choice}
              className={n <= value ? 'gold' : ''}
              onMouseEnter={() => preview(n)}
              onClick={() => {
                choose(n)
                preview(0)
              }}
            >
              ★
            </button>
          )
        })}
      </div>
      <div className="rating-actions">
        <button onClick={() => patch({ needsRating: false })}>Позже</button>
        <button
          className="rate-confirm"
          disabled={!choice}
          onClick={() => {
            patch({ rating: choice, needsRating: false })
            say('Оценка сохранена · ' + choice + ' / 10', '⭐')
          }}
        >
          Подтвердить
        </button>
      </div>
    </div>
  )
}
export function Card({ i, q, selected, patch, remove, say, mark }) {
  const [broken, fail] = useState('')
  async function copy(value, label) {
    if (!value) return say('Ссылка не указана', 'ℹ️')
    try {
      await navigator.clipboard.writeText(value)
      say(label + ' скопирован' + (label === 'Ссылка' ? 'а' : 'о'), '📋')
    } catch {
      const temp = document.createElement('textarea')
      temp.value = value
      temp.style.position = 'fixed'
      temp.style.opacity = '0'
      document.body.appendChild(temp)
      temp.select()
      try {
        if (!document.execCommand('copy')) throw Error()
        say(label === 'Ссылка' ? 'Ссылка скопирована' : 'Название скопировано', '📋')
      } catch {
        say('Браузер запретил копирование', '⚠️')
      } finally {
        temp.remove()
      }
    }
  }
  function visit() {
    if (url(i.link)) window.open(i.link, '_blank', 'noopener,noreferrer')
    else say('Укажите ссылку в настройках карточки', '🔗')
  }
  return (
    <div data-id={i.id} className={'series-item' + (selected ? ' active-match' : '')}>
      <div className="btn-wrapper">
        <div
          role="button"
          tabIndex={0}
          className={'series-btn' + (i.watched ? ' watched' : '')}
          onClick={visit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target === e.currentTarget) visit()
          }}
        >
          {i.imageUrl &&
          broken !== i.imageUrl &&
          /^(https?:|data:image\/|blob:|file:)/i.test(i.imageUrl) ? (
            <img
              src={i.imageUrl}
              alt={i.title}
              className="btn-img"
              style={{ objectPosition: 'center ' + i.imgPos + '%' }}
              onError={() => fail(i.imageUrl)}
            />
          ) : (
            <div className="img-placeholder">🎬</div>
          )}
          <div className="badges-container">
            {i.isSeries && !!(i.season || i.episode) && (
              <div className="season-badge show">
                S{i.season || 1} E{i.episode || 1}
              </div>
            )}
            {i.watched && !i.needsRating ? (
              <button
                type="button"
                title="Изменить оценку"
                className="rating-badge show top-score"
                style={{ cursor: 'pointer', fontFamily: 'inherit' }}
                onClick={(e) => {
                  e.stopPropagation()
                  patch({ needsRating: true })
                }}
              >
                {i.rating > 0 ? '⭐ ' + i.rating : '☆ Оценить'}
              </button>
            ) : (
              i.rating > 0 && (
                <div key={i.rating} className="rating-badge show">
                  ⭐ {i.rating}
                </div>
              )
            )}
          </div>
          <div className="title-container">
            <span
              className="title-text"
              title="Скопировать название"
              onClick={(e) => {
                e.stopPropagation()
                copy(i.title, 'Название')
              }}
            >
              <Highlight title={i.title} q={q} />
            </span>
          </div>
        </div>
        <button
          className={'watched-toggle-btn' + (i.watched ? ' is-watched' : '')}
          aria-label="Просмотрено"
          aria-pressed={i.watched}
          onClick={mark}
        >
          ✓
        </button>
        <button
          className={'hover-action-btn toggle-settings-btn' + (i.settingsOpen ? ' open' : '')}
          aria-label="Настройки карточки"
          aria-expanded={i.settingsOpen}
          onClick={() => patch({ settingsOpen: !i.settingsOpen })}
        >
          ▼
        </button>
      </div>
      {i.watched && i.needsRating && <Stars {...{ i, patch, say }} />}
      {i.settingsOpen && <Details {...{ i, patch, remove, say, copy }} />}
    </div>
  )
}
