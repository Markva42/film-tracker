import { initial } from './initial'
const TMDB_KEY = ''
export const hasKey = () => {
  try {
    return Boolean(localStorage.tmdbKey || (TMDB_KEY && !TMDB_KEY.startsWith('TMDB_')))
  } catch {
    return false
  }
}
export function today(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
const modes = {
  default: 'По умолчанию',
  alpha: 'А-Я (все)',
  'alpha-desc': 'Я-А (все)',
  watched: 'Сначала непросмотренные',
  unwatched: 'Сначала просмотренные',
}
for (const [k, v] of [
  ['alpha', 'А–Я'],
  ['alpha-desc', 'Я–А'],
]) {
  modes[k + '-watched'] = v + ' (просмотренные)'
  modes[k + '-unwatched'] = v + ' (непросмотренные)'
}
const views = ['Мои категории', 'Смотрю сейчас', 'Топ 20', 'Новинки']
const defaults = {
  color: '#121212',
  image: '',
  bgMode: 'color',
  uiOpacity: 75,
  watchedColor: '#d32f2f',
  actionColor: '#4caf50',
  uiColor: '30,30,30',
}
const uid = () => crypto.randomUUID?.() || Date.now() + '-' + Math.random()
const url = (s) => (/^https?:\/\//i.test(s) ? s : '')
const limit = (n, max) => Math.max(0, Math.min(max, Math.round(Number(n) || 0)))
function normalize(data) {
  if (!Array.isArray(data?.categories) || !data.categories.length) throw Error()
  const ids = new Set(),
    itemIds = new Set()
  const categories = data.categories.map((c) => {
    if (typeof c.name !== 'string' || !c.name.trim() || !Array.isArray(c.items)) throw Error()
    const id = typeof c.id === 'string' && c.id && !ids.has(c.id) ? c.id : uid()
    ids.add(id)
    return {
      id,
      name: c.name,
      type: c.type === 'snake' ? 'snake' : 'regular',
      items: c.items.map((i) => {
        if (typeof i.title !== 'string') throw Error()
        const itemId =
          typeof i.id === 'string' && /^[a-zA-Z0-9._-]+$/.test(i.id) && !itemIds.has(i.id)
            ? i.id
            : uid()
        itemIds.add(itemId)
        return {
          watching: !i.watched && !!(i.watching ?? (i.season || i.episode)),
          settingsOpen: !!i.settingsOpen,
          id: itemId,
          title: i.title.trim() || 'Без названия',
          watched: !!i.watched,
          watchedAt: i.watched && /^\d{4}-\d{2}-\d{2}$/.test(i.watchedAt) ? i.watchedAt : '',
          notify: !!i.notify,
          tvId: limit(i.tvId, 99999999),
          needsRating: !!i.watched && (i.needsRating ?? !Number(i.rating)),
          isSeries: !!i.isSeries,
          season: limit(i.season, 9999) || '',
          episode: limit(i.episode, 99999) || '',
          rating: limit(i.rating, 10),
          duration: limit(i.duration, 999999),
          imgPos: limit(i.imgPos ?? 50, 100),
          note: String(i.note ?? ''),
          imageUrl: String(i.imageUrl ?? ''),
          link: String(i.link ?? ''),
        }
      }),
    }
  })
  const sortMode =
    typeof data.sortMode === 'string' && Object.hasOwn(modes, data.sortMode)
      ? data.sortMode
      : 'default'
  return {
    categories,
    activeCatId: ids.has(data.activeCatId) ? data.activeCatId : categories[0].id,
    sortMode,
    hideWatched: !!data.hideWatched && !sortMode.endsWith('-watched'),
  }
}
function load() {
  try {
    return normalize(
      JSON.parse(localStorage.mcuTrackerV4 || localStorage.mcuTrackerV3 || 'null') || initial,
    )
  } catch {
    return { ...normalize(initial), blocked: true }
  }
}
function theme() {
  try {
    const t = JSON.parse(localStorage.globalSettings || '{}')
    return {
      ...defaults,
      ...t,
      uiColor: /^\d{1,3}, *\d{1,3}, *\d{1,3}$/.test(t.uiColor) ? t.uiColor : defaults.uiColor,
    }
  } catch {
    return defaults
  }
}
function backup(data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  a.download = 'mcu_tracker_backup.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
async function tmdb(path, query = '') {
  const key = localStorage.tmdbKey || TMDB_KEY
  if (!key || key.startsWith('TMDB_')) throw Error('Введите ключ TMDB в настройках')
  const res = await fetch(
    'https://api.themoviedb.org/3/' +
      path +
      '?' +
      new URLSearchParams({ api_key: key, language: 'ru-RU', query }),
    { signal: AbortSignal.timeout(12000) },
  )
  if (!res.ok) throw Error(res.status === 401 ? 'Проверьте ключ TMDB' : 'TMDB недоступен')
  return res.json()
}
const poster = (r) => ({
  imageUrl: r.poster_path ? 'https://image.tmdb.org/t/p/w500' + r.poster_path : '',
  rating: Math.round(r.vote_average || 0),
})
async function lookup(i) {
  const results = (
    await tmdb('search/' + (i.isSeries ? 'tv' : 'multi'), i.title.replace(/\s*\(.*$/, '').trim())
  ).results
  const r = results.find((x) => (i.isSeries || x.media_type === 'movie') && x.poster_path)
  if (!r) throw Error('Постер не найден')
  return {
    ...poster(r),
    rating: i.rating || poster(r).rating,
    ...(i.isSeries ? { tvId: r.id } : {}),
  }
}

function hexToRgb(hex) {
  let result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result
    ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
    : '0, 0, 0'
}
function rgbToHex(rgb) {
  const result = rgb.match(/\d+/g)
  if (!result) return '#000000'
  return `#${parseInt(result[0]).toString(16).padStart(2, '0')}${parseInt(result[1]).toString(16).padStart(2, '0')}${parseInt(result[2]).toString(16).padStart(2, '0')}`
}
function adjustRgb(rgbStr, amount) {
  let [r, g, b] = rgbStr.split(',').map(Number)
  r = Math.max(0, Math.min(255, r + amount))
  g = Math.max(0, Math.min(255, g + amount))
  b = Math.max(0, Math.min(255, b + amount))
  return `${r}, ${g}, ${b}`
}

function applyUiColor(rgbStr) {
  const hoverRgb = adjustRgb(rgbStr, 20)
  const navRgb = adjustRgb(rgbStr, -10)
  const inputRgb = adjustRgb(rgbStr, -5)
  document.documentElement.style.setProperty('--card-rgb', rgbStr)
  document.documentElement.style.setProperty('--card-hover-rgb', hoverRgb)
  document.documentElement.style.setProperty('--nav-rgb', navRgb)
  document.documentElement.style.setProperty('--input-rgb', inputRgb)
}

const uiColorPresets = [
  { hex: '#1e1e1e', rgb: '30, 30, 30', name: 'Графит' },
  { hex: '#0f172a', rgb: '15, 23, 42', name: 'Темно-синий' },
  { hex: '#2e1065', rgb: '46, 16, 101', name: 'Темно-фиолетовый' },
  { hex: '#064e3b', rgb: '6, 78, 59', name: 'Изумрудный' },
  { hex: '#450a0a', rgb: '69, 10, 10', name: 'Бордовый' },
  { hex: '#1f2937', rgb: '31, 41, 55', name: 'Сланцевый' },
]

export {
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
}
