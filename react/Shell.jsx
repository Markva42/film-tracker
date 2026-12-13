import React, { useEffect, useRef } from 'react'
import { views, modes } from './tracker'

export function Modal({ box, close }) {
  const field = useRef(null)
  useEffect(() => {
    const old = document.activeElement
    field.current?.focus()
    field.current?.select?.()
    return () => old?.focus?.()
  }, [])
  const Tag = box.multi ? 'textarea' : 'input'
  return (
    <div
      id={box.confirm ? 'confirmModal' : 'inputModal'}
      className="show"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        className="modal-box"
        onSubmit={(e) => {
          e.preventDefault()
          const value = field.current?.value?.trim()
          if (!box.confirm && !value) return
          close()
          box.ok(value)
        }}
      >
        <h3>{box.title}</h3>
        {box.confirm ? (
          <p id="confirmText">{box.text}</p>
        ) : (
          <Tag
            ref={field}
            className="modal-input"
            id={box.multi ? 'inputModalTextarea' : 'inputModalField'}
            required
            defaultValue={box.value || ''}
            placeholder={box.placeholder || 'Введите название...'}
          />
        )}
        <div className="modal-actions">
          <button type="button" className="btn-cancel" onClick={close}>
            Отмена
          </button>
          <button className={box.delete ? 'btn-delete' : 'btn-confirm'}>
            {box.button || 'ОК'}
          </button>
        </div>
      </form>
    </div>
  )
}
export function Sidebar({ side, toggle, view, go, tools, gear, children }) {
  return (
    <>
      <div className={'sidebar-overlay' + (side ? ' show' : '')} onClick={toggle} />
      <div className={'sidebar' + (side ? ' show' : '') + (children ? ' preferences' : '')} inert={side ? undefined : ''}>
        {children ? <>
          <div className="sidebar-header">
            <button className="data-btn back-menu" aria-label="Назад в меню" onClick={()=>gear(false)}>←</button>
            <div className="sidebar-title">Настройки и данные</div>
            <button className="data-btn" aria-label="Закрыть" onClick={toggle}>✕</button>
          </div>
          {children}
        </> : <>
        <div className="sidebar-header">
          <img
            className="sidebar-logo"
            src={document.querySelector('link[rel=icon]').href}
            alt="Логотип"
          />
          <div className="sidebar-title">Мой Трекер</div>
        </div>
        <div className="sidebar-menu">
          {views.map((v, n) => (
            <div
              key={v}
              role="button"
              tabIndex={0}
              className={'sidebar-item' + (view === n ? ' active' : '')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') go(n)
              }}
              onClick={() => go(n)}
            >
              {['📁', '👀', '🔥', '✨'][n]} {v}
            </div>
          ))}
          {['История и статистика', 'Новые серии', 'Синхронизация'].map((name, n) => (
            <button key={name} className="sidebar-item tool-link" onClick={() => tools(name)}>
              {['📊', '🔔', '🔄'][n]} {name}
            </button>
          ))}
          <button className="sidebar-item settings-link" onClick={()=>gear(true)}>⚙️ Настройки</button>
        </div>
        </>}
      </div>
      <button className="burger-btn" aria-label="Открыть меню" title="Открыть меню" aria-expanded={side} onClick={toggle}>
        <img src={document.querySelector('link[rel=icon]').href} alt="" />
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
          <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </>
  )
}
export function Search({
  panel,
  toggle,
  addMode,
  mode,
  value,
  input,
  count,
  index,
  jump,
  add,
  batch,
  online,
}) {
  const ref = useRef()
  useEffect(() => {
    if (panel) ref.current.focus()
  }, [panel, addMode])
  return (
    <>
      <button
        className={'floating-btn search-toggle-btn' + (panel ? ' active' : '')}
        id="searchToggleBtn"
        onClick={toggle}
      >
        🔍
      </button>
      <div
        className={'search-panel-wrapper' + (panel ? ' show' : '')}
        id="searchPanelWrapper"
        inert={panel ? undefined : ''}
      >
        <form
          className="search-panel-content"
          onSubmit={(e) => {
            e.preventDefault()
            if (addMode) add()
            else jump(1)
          }}
        >
          <input
            ref={ref}
            type="text"
            id="mainInput"
            placeholder={addMode ? 'Введите название...' : 'Поиск...'}
            value={value}
            onChange={(e) => input(e.target.value)}
            onKeyDown={(e) => {
              if (!addMode && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) {
                e.preventDefault()
                jump(e.key === 'ArrowUp' || e.shiftKey ? -1 : 1)
              }
            }}
          />
          <div className={'search-nav' + (!addMode ? ' show' : '')} id="searchNav">
            <button type="button" onClick={() => jump(-1)}>
              ❮
            </button>
            <span className="search-count" id="searchCount">
              {count ? index + 1 : 0}/{count}
            </span>
            <button type="button" onClick={() => jump(1)}>
              ❯
            </button>
          </div>
          {!online && (
            <>
              <button
                type="button"
                id="modeBtn"
                className={'mode-btn' + (!addMode ? ' search-mode' : '')}
                onClick={mode}
                title="Режим"
              >
                {addMode ? '➕' : '🔍'}
              </button>
              <button
                type="button"
                className="bulk-add-btn"
                onClick={batch}
                title="Добавить списком"
              >
                📋
              </button>
              {addMode && (
                <button id="actionBtn" style={{ display: 'block' }} className="action-btn">
                  Добавить
                </button>
              )}
            </>
          )}
          <button type="button" className="close-search-btn" onClick={toggle} title="Закрыть">
            ✖
          </button>
        </form>
      </div>
    </>
  )
}
export function Categories({ cats, cat, move, rename, select, data, change, filter, menu, q }) {
  const ref = useRef()
  const ready = useRef(false)
  const at = cats.indexOf(cat)
  React.useLayoutEffect(() => {
    const nav = ref.current
    function center() {
      const active = nav.querySelector('.active')
      if (active)
        nav.scrollBy({
          left:
            active.getBoundingClientRect().left -
            nav.getBoundingClientRect().left +
            (active.offsetWidth - nav.clientWidth) / 2,
          behavior: ready.current ? 'smooth' : 'instant',
        })
    }
    center()
    ready.current = true
    window.addEventListener('resize', center)
    return () => window.removeEventListener('resize', center)
  }, [cat.id, at, cats.map((c) => c.name).join('/')])
  const plus = (left) => (
    <button className="add-cat-btn" title="Добавить категорию" onClick={() => rename(null, left)}>
      +
    </button>
  )
  function arrow(direction) {
    const nearby = cats[(at + direction + cats.length) % cats.length]
    return (
      <button
        className={
          'nav-arrow' +
          (q && nearby.items.some((i) => i.title.toLowerCase().includes(q)) ? ' found' : '')
        }
        id={direction < 0 ? 'leftArrow' : 'rightArrow'}
        onClick={() => select(nearby.id, direction)}
      >
        {direction < 0 ? '❮' : '❯'}
      </button>
    )
  }
  return (
    <div className="nav-wrapper" id="navWrapper">
      {plus(true)}
      {arrow(-1)}
      <div className="top-nav" id="navBar" ref={ref}>
        {cats.map((c, n) => (
          <button
            className={
              'nav-btn' +
              (cat === c ? ' active' : '') +
              (q && c.items.some((i) => i.title.toLowerCase().includes(q)) ? ' found' : '')
            }
            draggable
            key={c.id}
            onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              move(
                cats.findIndex((x) => x.id === e.dataTransfer.getData('text/plain')),
                n,
              )
            }}
            onClick={() => select(c.id, n - at)}
          >
            {c.name}
          </button>
        ))}
      </div>
      {arrow(1)}
      {plus(false)}
      <div className="filter-wrapper">
        <button
          className="control-btn"
          id="filterBtn"
          onClick={() => menu(!filter)}
          title="Фильтры"
        >
          🔀
        </button>
        <div className={'filter-menu' + (filter ? ' show' : '')} id="filterMenu">
          {[
            'default',
            'alpha',
            'alpha-desc',
            'alpha-watched',
            'alpha-unwatched',
            'alpha-desc-watched',
            'alpha-desc-unwatched',
            'watched',
            'unwatched',
          ].map((k) => (
            <div
              key={k}
              data-sort={k}
              className={'filter-item' + (k === data.sortMode ? ' active' : '')}
              onClick={() => {
                change({ sortMode: k, ...(k.endsWith('-watched') ? { hideWatched: false } : {}) })
                menu(false)
              }}
            >
              {modes[k]}
            </div>
          ))}
          <div
            className="filter-item"
            onClick={() =>
              change({
                hideWatched: !data.hideWatched,
                sortMode: data.sortMode.replace(/-watched$/, ''),
              })
            }
          >
            <span>Скрыть просмотренные</span>
            <input id="hideWatchedCheck" type="checkbox" readOnly checked={data.hideWatched} />
          </div>
        </div>
      </div>
    </div>
  )
}
export function Progress({ items }) {
  const done = items.filter((i) => i.watched),
    percent = Math.round((done.length * 100) / (items.length || 1))
  const mins = done.reduce((sum, i) => sum + Number(i.duration || 0), 0)
  return (
    <div className="progress-wrapper" id="progressWrapper">
      <span className="progress-mark">0</span>
      <div className="progress-container">
        <div className="progress-bar" id="progressBar" style={{ width: percent + '%' }} />
        <div className="progress-text" id="progressText">
          {done.length} / {items.length} ({percent}%)
        </div>
      </div>
      <span className="progress-mark">100</span>
      <span id="totalHoursText">
        {Math.floor(mins / 60)} ч.{mins % 60 ? ' ' + (mins % 60) + ' мин.' : ''}
      </span>
    </div>
  )
}
