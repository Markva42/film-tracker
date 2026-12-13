import React, { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'

import './style.css'

import {
  views,
  modes,
  lookup,
  tmdb,
  limit,
  url,
  backup,
  hexToRgb,
  rgbToHex,
  uiColorPresets,
  defaults,
  uid,
  normalize,
  load,
  theme,
  adjustRgb,
  applyUiColor,
  poster,
} from './tracker'
import { Card, Highlight } from './Cards'
import { Categories, Progress, Search, Sidebar, Modal } from './Shell'
import { Settings } from './Settings'
import './fixes.css'
import { today, hasKey } from './tracker'
import { LibraryTools } from './LibraryTools'
import './tools.css'

function appearance(t) {
  const safe = { ...defaults }
  for (const k of ['color', 'watchedColor', 'actionColor'])
    if (/^#[a-f0-9]{6}$/i.test(t?.[k])) safe[k] = t[k]
  if (/^\d{1,3}, *\d{1,3}, *\d{1,3}$/.test(t?.uiColor)) safe.uiColor = adjustRgb(t.uiColor, 0)
  if (typeof t?.image === 'string') safe.image = t.image
  safe.bgMode = t?.bgMode === 'image' || (!t?.bgMode && safe.image) ? 'image' : 'color'
  safe.uiOpacity = Math.max(10, limit(t?.uiOpacity ?? 75, 100))
  return safe
}
function applyTheme(t) {
  const style = document.documentElement.style
  style.setProperty('--ui-opacity', t.uiOpacity / 100)
  for (const [property, color] of [
    ['--btn-action', t.actionColor],
    ['--arrow-color', t.actionColor],
    ['--btn-watched', t.watchedColor],
  ])
    style.setProperty(property, 'rgba(' + hexToRgb(color) + ',.9)')
  applyUiColor(t.uiColor)
  const image = t.bgMode === 'image' && /^(https?:|file:|data:image\/)/i.test(t.image)
  document.body.style.backgroundColor = image ? '#000' : t.color
  document.body.style.backgroundImage = image ? 'url(' + JSON.stringify(t.image) + ')' : 'none'
}
function App() {
  const [tool, openTool] = useState('')
  const [auto, autoSet] = useState(() => {
    try {
      return localStorage.posterAuto !== 'off'
    } catch {
      return false
    }
  })
  const [data, set] = useState(load),
    [t, paint] = useState(() => appearance(theme()))
  const [view, setView] = useState(0),
    [side, sidebar] = useState(false),
    [settings, gear] = useState(false),
    [filter, menu] = useState(false)
  const [panel, show] = useState(false),
    [addMode, mode] = useState(false),
    [value, write] = useState(''),
    [cursor, seek] = useState(-1)
  const [box, ask] = useState(null),
    [toast, tell] = useState(null),
    [warning, warn] = useState('')
  const [busy, work] = useState(false),
    [feed, list] = useState(null),
    [retry, reload] = useState(0),
    [direction, slide] = useState('')
  const cats = data.categories,
    cat = cats.find((c) => c.id === data.activeCatId),
    online = view > 1
  const q = panel && !addMode ? value.trim().toLowerCase() : ''
  const snake = !view && cat.type === 'snake'
  const say = (text, icon = '✅', undo) => tell({ text, icon, undo })
  const change = (p) => set((d) => ({ ...d, ...p }))
  function edit(id, fn) {
    set((d) => ({ ...d, categories: d.categories.map((c) => (c.id === id ? fn(c) : c)) }))
  }
  function modify(id, fn) {
    edit(id, (c) => ({ ...c, items: fn(c.items) }))
  }
  function patch(i, p, title) {
    modify(i.owner, (a) =>
      a.map((x) =>
        x.id === i.id && (!title || x.title === title)
          ? {
              ...x,
              ...p,
              ...(p.title && p.title !== x.title ? { tvId: 0 } : {}),
              ...(title && x.rating ? { rating: x.rating } : {}),
            }
          : x,
      ),
    )
  }
  React.useLayoutEffect(() => applyTheme(t), [t])
  React.useLayoutEffect(() => {
    if (data.blocked) return
    try {
      localStorage.setItem('mcuTrackerV4', JSON.stringify(data))
      localStorage.setItem('globalSettings', JSON.stringify(t))
      warn('')
    } catch {
      warn('Сохранение недоступно. Экспортируйте резервную копию в настройках.')
    }
  }, [data, t])
  useEffect(() => {
    const timer = setTimeout(() => tell(null), toast?.undo ? 5500 : 2800)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    function sync(e) {
      if (
        e.key === 'mcuTrackerV4' &&
        e.newValue &&
        e.newValue === localStorage.mcuTrackerV4 &&
        e.newValue !== JSON.stringify(data)
      ) {
        try {
          const next = JSON.parse(e.newValue)
          const checked = normalize(next)
          set(checked)
          tell(null)
          ask(null)
        } catch {
          warn('Данные в другой вкладке изменились. Сделайте экспорт.')
        }
      }
      if (e.key === 'globalSettings') paint(appearance(theme()))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [data])
  function apply(next, key) {
    try {
      if (key) localStorage.setItem('tmdbKey', key)
      else localStorage.removeItem('tmdbKey')
    } catch {
      say('Не удалось сохранить ключ', '⚠️')
    }
    paint(appearance(next))
    gear(false)
    reload((n) => n + 1)
  }
  function go(n) {
    sidebar(false)
    gear(false)
    menu(false)
    setView(n)
    mode(false)
    write('')
    show(false)
    seek(-1)
    if (n > 1) {
      list(null)
      reload((v) => v + 1)
    }
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (!online) return
    let live = true
    list(null)
    tmdb(view === 2 ? 'trending/movie/week' : 'movie/upcoming')
      .then((r) => {
        if (live)
          list(
            r.results.slice(0, 20).map((m) => ({
              id: m.id,
              title: m.title || m.name,
              date: m.release_date || '',
              score: m.vote_average || 0,
              ...poster(m),
            })),
          )
      })
      .catch((e) => {
        if (live) list(e.message)
      })
    return () => {
      live = false
    }
  }, [view, retry])
  function select(id, dir) {
    if (id === cat.id) return
    slide(dir > 0 ? 'forward' : 'backward')
    change({ activeCatId: id })
    seek(-1)
  }
  function move(from, to) {
    if (from < 0 || to < 0 || to >= cats.length) return
    const a = [...cats]
    a.splice(to, 0, a.splice(from, 1)[0])
    change({ categories: a })
  }
  function rename(c, left = false) {
    ask({
      title: c ? 'Переименовать категорию' : 'Новая категория',
      value: c?.name,
      ok: (name) => {
        if (c) edit(c.id, (x) => ({ ...x, name }))
        else {
          const next = { id: uid(), type: 'regular', name, items: [] }
          change({ categories: left ? [next, ...cats] : [...cats, next], activeCatId: next.id })
          seek(-1)
        }
      },
    })
  }
  function confirmAction(text, ok, button = 'Удалить') {
    ask({ confirm: true, title: button + '?', text, ok, button, delete: button === 'Удалить' })
  }
  function drop(c) {
    if (cats.length === 1) return say('Нельзя удалить последнюю категорию', '⚠️')
    confirmAction('Удалить «' + c.name + '» вместе со всеми записями?', () => {
      const next = cats.filter((x) => x.id !== c.id)
      change({ categories: next, activeCatId: c === cat ? next[0].id : cat.id })
      tell(null)
    })
  }
  function bulk(isSeries) {
    confirmAction(
      'Изменить тип всех записей в «' + cat.name + '»?',
      () => modify(cat.id, (a) => a.map((i) => ({ ...i, isSeries }))),
      'Применить',
    )
  }
  function remove(i) {
    const owner = cats.find((c) => c.id === i.owner),
      index = owner.items.findIndex((x) => x.id === i.id)
    confirmAction('Удалить «' + i.title + '»?', () => {
      modify(owner.id, (a) => a.filter((x) => x.id !== i.id))
      say('Удалено', '🗑️', () =>
        modify(owner.id, (a) => [...a.slice(0, index), owner.items[index], ...a.slice(index)]),
      )
    })
  }
  const [recent, setRecent] = useState([])
  useEffect(() => setRecent([]), [view, cat.id, data.sortMode, data.hideWatched])
  function mark(i) {
    if (!i.watched) setRecent((ids) => [...ids, i.id])
    patch(i, {
      watched: !i.watched,
      watchedAt: i.watched ? '' : today(),
      watching: false,
      needsRating: !i.watched,
    })
    say(i.watched ? 'Отметка снята' : 'Просмотрено', '✅', () =>
      patch(i, {
        watched: i.watched,
        watchedAt: i.watchedAt,
        watching: i.watching,
        needsRating: i.needsRating,
      }),
    )
  }
  function add(titles, extra = {}) {
    const entries = titles
      .map((title) => title.trim())
      .filter(Boolean)
      .map((title) => ({
        title,
        id: uid(),
        watched: false,
        watching: view === 1,
        isSeries: /сериал/i.test(cat.name),
        season: '',
        episode: '',
        note: '',
        rating: 0,
        duration: 0,
        imageUrl: '',
        link: '',
        imgPos: 50,
        settingsOpen: false,
        ...extra,
      }))
    if (!entries.length) return
    modify(cat.id, (a) => a.concat(entries))
    if (auto && hasKey()) fetchNewPosters(entries, cat.id)
    if (data.sortMode.endsWith('-watched') && !view) change({ sortMode: 'default' })
    if (!online) write('')
    say('Добавлено в «' + cat.name + '»: ' + entries.length, '➕')
  }
  async function fetchNewPosters(entries, owner) {
    let misses = 0
    for (const i of entries) {
      if (i.imageUrl) continue
      try {
        const result = await lookup(i)
        modify(owner, (a) =>
          a.map((x) =>
            x.id === i.id && !x.imageUrl && x.title === i.title && x.isSeries === i.isSeries
              ? { ...x, ...result, rating: x.rating || result.rating }
              : x,
          ),
        )
      } catch (e) {
        if (e.message !== 'Постер не найден') {
          say(e.message, '⚠️')
          return
        }
        misses++
      }
    }
    if (misses) say('Без постеров: ' + misses + '. Можно добавить вручную.', '🖼️')
  }
  const single = () => ask({ title: 'Добавить', ok: (title) => add([title]) })
  const batch = () =>
    ask({
      title: 'Массовое добавление',
      multi: true,
      placeholder: 'Вставьте названия через запятую или с новой строки...',
      ok: (s) => add(s.split(/[\n,]+/)),
    })
  async function restore(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      const raw = JSON.parse((await f.text()).replace(/^\uFEFF/, ''))
      const next = normalize(raw)
      confirmAction(
        'Заменить текущую коллекцию? Категорий в копии: ' + next.categories.length,
        () => {
          try {
            localStorage.setItem('mcuTrackerV4', JSON.stringify(next))
          } catch {
            return say('Не удалось записать копию. Коллекция сохранена без изменений.', '⚠️')
          }
          set(next)
          if (raw.globalSettings) paint(appearance(raw.globalSettings))
          go(0)
          say('Данные загружены', '📂')
        },
        'Импортировать',
      )
    } catch {
      say('Некорректная копия. Коллекция не изменена.', '⚠️')
    }
  }
  async function posters() {
    work(true)
    let count = 0
    try {
      for (const i of cat.items.filter((x) => !x.imageUrl)) {
        try {
          const result = await lookup(i)
          modify(cat.id, (a) =>
            a.map((x) =>
              x.id === i.id && x.title === i.title && !x.imageUrl
                ? { ...x, ...result, rating: x.rating || result.rating }
                : x,
            ),
          )
          count++
        } catch (e) {
          if (e.message !== 'Постер не найден') throw e
        }
      }
      say('Найдено постеров: ' + count, '🖼️')
    } catch (e) {
      say(e.message, '⚠️')
    } finally {
      work(false)
    }
  }
  const sort = data.sortMode
  let rows = online
    ? Array.isArray(feed)
      ? feed
      : []
    : (view ? cats : [cat]).flatMap((c) => c.items.map((i) => ({ ...i, owner: c.id })))
  const awaiting = (i) => i.watched && i.needsRating && recent.includes(i.id)
  if (view === 1) rows = rows.filter((i) => (i.watching && !i.watched) || awaiting(i))
  if (!view) {
    if (data.hideWatched || sort.endsWith('-unwatched'))
      rows = rows.filter((i) => !i.watched || awaiting(i))
    if (sort.endsWith('-watched')) rows = rows.filter((i) => i.watched)
    if (sort.startsWith('alpha'))
      rows.sort((a, b) => a.title.localeCompare(b.title, 'ru') * (sort.includes('desc') ? -1 : 1))
    else if (sort !== 'default')
      rows.sort((a, b) => (a.watched - b.watched) * (sort === 'watched' ? 1 : -1))
  }
  const matches = q ? rows.filter((i) => i.title.toLowerCase().includes(q)) : []
  const index = Math.min(cursor, matches.length - 1)
  const current = matches[index]?.id
  function jump(step) {
    if (!matches.length) return
    const n =
      index < 0
        ? step > 0
          ? 0
          : matches.length - 1
        : (index + step + matches.length) % matches.length
    seek(n)
    document
      .querySelector('[data-id="' + matches[n].id + '"]')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  function toggle() {
    if (panel) write('')
    if (!panel) window.scrollTo({ top: 0, behavior: 'instant' })
    show(!panel)
    mode(false)
    seek(-1)
    gear(false)
  }
  useEffect(() => {
    function outside(e) {
      if (!e.target.closest('.filter-wrapper')) menu(false)
    }
    function key(e) {
      if (tool) return
      if (e.key === 'Escape') {
        if (box) ask(null)
        else if (settings) gear(false)
        else if (side) sidebar(false)
        else if (filter) menu(false)
        else if (panel) toggle()
        return
      }
      if (
        box ||
        settings ||
        side ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target.matches('input,textarea,select')
      )
        return
      if (!online && !panel && e.code === 'KeyN') {
        e.preventDefault()
        window.scrollTo(0, 0)
        show(true)
        mode(true)
      }
    }
    document.addEventListener('keydown', key)
    document.addEventListener('click', outside)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('click', outside)
    }
  }, [box, settings, side, filter, panel, online, tool])
  return (
    <>
      <div id="toast-container" role="status">
        {(warning || data.blocked) && (
          <div className="toast">
            {warning || 'Не удалось прочитать сохранение. Автозапись отключена до импорта копии.'}
          </div>
        )}
        {toast && (
          <div className="toast">
            <span>{toast.icon}</span>
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                onClick={() => {
                  toast.undo()
                  tell(null)
                }}
              >
                Отменить
              </button>
            )}
          </div>
        )}
      </div>
      <Sidebar
        tools={(name) => {
          sidebar(false)
          openTool(name)
        }}
        {...{ view, go, side }}
        toggle={() => {
          sidebar(!side)
          gear(false)
        }}
      />
      <LibraryTools {...{ tool, openTool, data, set, say, retry }} />
      <Search
        {...{ panel, toggle, addMode, online, value, jump, index, batch }}
        input={(s) => {
          write(s)
          seek(-1)
        }}
        mode={() => {
          mode(!addMode)
          seek(-1)
        }}
        count={matches.length}
        add={() => add([value])}
      />
      <button className="floating-btn global-settings-btn" onClick={() => gear(!settings)}>
        ⚙️
      </button>
      <div className={'page-content' + (panel ? ' search-open' : '')} id="pageContent">
        {!view ? (
          <>
            <Categories {...{ cats, cat, move, rename, select, data, change, filter, menu, q }} />
            <Progress items={cat.items} />
          </>
        ) : (
          <div id="viewTitle" className="view-title show">
            {views[view]}
          </div>
        )}
        <div
          key={view + cat.id}
          id="app"
          className={(snake ? 'snake-grid' : 'regular-grid') + ' ' + direction}
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) slide('')
          }}
        >
          {online ? (
            feed === null ? (
              <div className="loader-container wide">
                <div className="spinner" />
                <p>Загрузка...</p>
              </div>
            ) : typeof feed === 'string' ? (
              <div className="wide">
                {feed}{' '}
                <button className="data-btn" onClick={() => reload(retry + 1)}>
                  Повторить
                </button>
              </div>
            ) : (
              rows.map((i) => (
                <div
                  key={i.id}
                  data-id={i.id}
                  className={'tmdb-card' + (i.id === current ? ' active-match' : '')}
                >
                  {i.imageUrl ? <img src={i.imageUrl} alt="" /> : <div className="empty-poster" />}
                  <div className="tmdb-info">
                    <h4>
                      <Highlight title={i.title} q={q} />
                    </h4>
                    <p>
                      ⭐ {i.score.toFixed(1)} | {i.date}
                    </p>
                  </div>
                  <button
                    title={'Добавить в «' + cat.name + '»'}
                    className="tmdb-add-btn"
                    onClick={() =>
                      add([i.title], {
                        imageUrl: i.imageUrl,
                        rating: i.rating,
                        isSeries: false,
                        duration: 120,
                      })
                    }
                  >
                    +
                  </button>
                </div>
              ))
            )
          ) : (
            [...rows, null].map((i, n) => (
              <React.Fragment key={i?.id || 'add'}>
                {snake && n % 3 !== 0 && <div className="arrow-cell">→</div>}
                {i ? (
                  <Card
                    {...{ i, q, say }}
                    selected={current === i.id}
                    patch={(p, title) => patch(i, p, title)}
                    remove={() => remove(i)}
                    mark={() => mark(i)}
                  />
                ) : (
                  <div className="series-item">
                    <div
                      className="add-card"
                      role="button"
                      aria-label="Добавить"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') single()
                      }}
                      onClick={single}
                    >
                      <div className="plus-icon">+</div>
                    </div>
                  </div>
                )}
              </React.Fragment>
            ))
          )}
        </div>
      </div>
      {settings && (
        <Settings
          auto={auto}
          changeAuto={(enabled) => {
            autoSet(enabled)
            localStorage.posterAuto = enabled ? 'on' : 'off'
          }}
          {...{ data, apply, restore, rename, edit, move, drop, bulk, posters, busy }}
          theme={t}
        />
      )}
      {box && <Modal box={box} close={() => ask(null)} />}
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
