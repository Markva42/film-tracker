import React, { useState } from 'react'
import { hexToRgb, rgbToHex, uiColorPresets, backup } from './tracker'

export function Settings({
  auto,
  changeAuto,
  data,
  theme,
  apply,
  restore,
  rename,
  edit,
  move,
  drop,
  bulk,
  posters,
  busy,
}) {
  const [t, set] = useState(theme)
  const [help, setHelp] = useState(false)
  const [key, change] = useState(() => {
    try {
      return localStorage.tmdbKey || ''
    } catch {
      return ''
    }
  })
  const update = (k, v) => set({ ...t, [k]: v })
  function colors(ui) {
    const color = ui ? rgbToHex(t.uiColor) : t.color
    const select = (v) => (ui ? update('uiColor', hexToRgb(v)) : update('color', v))
    return (
      <>
        <div className="color-swatches" id={ui ? 'uiColorSwatches' : undefined}>
          {uiColorPresets.map((p, n) => {
            const hex = !ui && !n ? '#121212' : p.hex
            return (
              <div
                key={hex}
                title={p.name}
                className={'color-swatch' + (hex === color ? ' active' : '')}
                style={{ background: hex }}
                onClick={() => select(hex)}
              />
            )
          })}
        </div>
        <div className="custom-color-row">
          <input
            id={ui ? 'uiColorInput' : 'bgColorInput'}
            type="color"
            value={color}
            onChange={(e) => select(e.target.value)}
          />
          <span>Свой цвет</span>
        </div>
      </>
    )
  }
  return (
    <div className="global-modal show" id="globalSettingsModal">
      <h3>Настройки и Данные</h3>
      <div className="settings-group">
        <label className="settings-label">Данные (Сохранение)</label>
        <div className="data-actions-grid">
          <button className="data-btn" onClick={() => backup({ ...data, globalSettings: theme })}>
            ⬇️ Экспорт
          </button>
          <label className="data-btn">
            ⬆️ Импорт
            <input hidden type="file" id="importFile" accept=".json" onChange={restore} />
          </label>
        </div>
        <button
          className="fetch-poster-btn"
          disabled={busy}
          style={{
            marginTop: 5,
            background: 'rgba(255,255,255,.1)',
            color: '#fff',
            borderColor: 'var(--input-border)',
          }}
          onClick={posters}
        >
          {busy ? 'Поиск…' : '🪄 Найти постеры для всех'}
        </button>
      </div>
      <div className="settings-group">
        <label className="settings-label">Управление категориями</label>
        <div className="cat-settings-list" id="categorySettingsList">
          {data.categories.map((c, n) => (
            <div className="cat-settings-row" key={c.id}>
              <span title="Переименовать" className="cat-settings-name" onClick={() => rename(c)}>
                {c.name}
              </span>
              <div className="cat-settings-actions">
                <button
                  className="cat-action-btn"
                  title="Изменить расположение"
                  onClick={() =>
                    edit(c.id, (x) => ({ ...x, type: x.type === 'snake' ? 'regular' : 'snake' }))
                  }
                >
                  {c.type === 'snake' ? '🐍' : '🔲'}
                </button>
                {n > 0 && (
                  <button className="cat-action-btn" onClick={() => move(n, n - 1)}>
                    ⬆️
                  </button>
                )}
                {n < data.categories.length - 1 && (
                  <button className="cat-action-btn" onClick={() => move(n, n + 1)}>
                    ⬇️
                  </button>
                )}
                <button className="cat-action-btn del-cat" onClick={() => drop(c)}>
                  🗑️
                </button>
              </div>
            </div>
          ))}
        </div>
        <button className="add-cat-settings-btn" onClick={() => rename()}>
          ➕ Добавить категорию
        </button>
        <div style={{ display: 'flex', gap: 5, marginTop: 10 }}>
          <button className="bulk-btn" onClick={() => bulk(false)}>
            🎬 Все фильмы
          </button>
          <button className="bulk-btn" onClick={() => bulk(true)}>
            📺 Все сериалы
          </button>
        </div>
      </div>
      <div className="settings-group">
        <label className="settings-label">Цвет интерфейса</label>
        {colors(true)}
      </div>
      <div className="settings-group">
        <label className="settings-label">Тип фона</label>
        <div className="bg-toggle">
          {['color', 'image'].map((v, n) => (
            <button
              key={v}
              className={t.bgMode === v ? 'active' : ''}
              onClick={() => update('bgMode', v)}
            >
              {n ? 'Картинка' : 'Цвет'}
            </button>
          ))}
        </div>
      </div>
      {t.bgMode === 'color' ? (
        <div className="settings-group" id="colorSettingsGroup">
          {colors(false)}
        </div>
      ) : (
        <div className="settings-group" id="imageSettingsGroup">
          <label className="settings-label">Ссылка на обои (URL)</label>
          <input
            id="bgImageInput"
            type="text"
            placeholder="https://..."
            value={t.image}
            onChange={(e) => update('image', e.target.value)}
          />
        </div>
      )}
      <div className="settings-group">
        <label className="settings-label">Цвета кнопок</label>
        {['watchedColor', 'actionColor'].map((k, n) => (
          <div key={k} className="custom-color-row" style={{ justifyContent: 'space-between' }}>
            <span>{n ? 'Добавить / Поиск:' : 'Просмотренные:'}</span>
            <input
              type="color"
              id={k + 'Input'}
              value={t[k]}
              onChange={(e) => update(k, e.target.value)}
            />
          </div>
        ))}
      </div>
      <div className="settings-group">
        <label className="settings-label">Прозрачность интерфейса</label>
        <div className="opacity-slider-container">
          <input
            type="range"
            id="opacityInput"
            min="10"
            max="100"
            value={t.uiOpacity}
            onChange={(e) => update('uiOpacity', +e.target.value)}
          />
          <span className="opacity-value">{t.uiOpacity}%</span>
        </div>
      </div>
      <details>
        <summary>TMDB</summary>
        <label className="toggle-switch-row">
          <span>Автопоиск постеров при добавлении</span>
          <input type="checkbox" checked={auto} onChange={(e) => changeAuto(e.target.checked)} />
        </label>
        <div className="tmdb-key-row">
          <input
            type="password"
            autoComplete="off"
            aria-label="Ключ TMDB"
            value={key}
            placeholder="Свой ключ TMDB"
            onChange={(e) => change(e.target.value.trim())}
          />
          <button
            type="button"
            className="tmdb-help"
            aria-label="Зачем нужен ключ TMDB?"
            aria-controls="tmdb-info"
            aria-expanded={help}
            onClick={() => setHelp(!help)}
          >
            ?
          </button>
        </div>
        <div id="tmdb-info" hidden={!help}>
          Ключ нужен для поиска постеров, загрузки рейтингов, сезонов и серий, а также для разделов
          «Топ 20» и «Новинки».
          <p>Без ключа можно вести коллекцию, отмечать просмотренное и ставить звёзды.</p>
          <a
            href="https://www.themoviedb.org/settings/api"
            target="_blank"
            rel="noopener noreferrer"
          >
            Открыть настройки API на TMDB ↗
          </a>
          <p>
            Войдите в аккаунт и при необходимости запросите доступ. Скопируйте короткий API Key
            (v3), вставьте его в поле выше и нажмите «Применить».
          </p>
          Ключ хранится в этом браузере и не попадает в резервную копию.
        </div>
      </details>
      <button className="save-btn" onClick={() => apply(t, key)}>
        Применить
      </button>
    </div>
  )
}
