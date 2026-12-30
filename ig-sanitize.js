/**
 * IG Sanitize: bulk delete your own Instagram comments and reposts
 *
 * Runs in the browser console on Instagram's own "Your Activity" page. It
 * presses the same Select and Delete buttons you would, and makes no network
 * requests of its own.
 *
 * 1. Log in on a desktop browser and open
 *    https://www.instagram.com/your_activity/interactions/comments/
 * 2. Set TARGETS below to what you want deleted.
 * 3. Open the console (Chrome: Ctrl+Shift+J, or Cmd+Option+J on a Mac).
 * 4. Paste this whole file, press Enter, and leave the tab open.
 *
 * Pause:   igSanitize.stop()
 * Status:  igSanitize.state
 *
 * Deleting is permanent.
 *
 * Based on the original script by sbolel
 * (https://gist.github.com/sbolel/a2b2bfde16b3ab185fbc2e2049240abc)
 *
 * @license MIT
 */
;(() => {
  // Settings
  const TARGETS = ['comments'] // ['comments'], ['reposts'] or ['comments', 'reposts']
  const BATCH_SIZE = [20, 40] // items per batch, random within this range
  const REST_MS = [240000, 420000] // rest between batches: 4 to 7 minutes
  const TICK_DELAY_MS = [400, 1500] // pause between ticking one item and the next
  const MAX_ITEMS = 500 // stop after about this many items
  const LOOKAHEAD = 80 // items to load before choosing a batch
  const MAX_TRIES = 2 // skip an item after this many failed deletes

  const STATUS_KEY = 'ig_sanitize_status',
    STOP_KEY = 'ig_sanitize_stop',
    TRIES_KEY = 'ig_sanitize_tries'
  if (window.igSanitize && window.igSanitize.state.running)
    return console.warn('IG Sanitize is already running in this tab.')
  const old = JSON.parse(localStorage.getItem(STATUS_KEY) || 'null')
  if (old && old.running && Date.now() - old.beat < 180000) throw new Error('already running in another tab')
  localStorage.removeItem(STOP_KEY)
  const ERR =
    /something went wrong|problem deleting|please try again|try again later|we limit how often|action blocked|restrict certain activity|temporarily blocked/i
  const state = {
    running: false,
    stopRequested: false,
    deleted: {},
    stuck: 0,
    nextBatchAt: null,
    status: 'idle',
    history: [],
    beat: 0,
  }
  const tries = JSON.parse(localStorage.getItem(TRIES_KEY) || '{}')
  const save = () => {
    state.beat = Date.now()
    localStorage.setItem(STATUS_KEY, JSON.stringify(state))
  }
  const stopping = () => state.stopRequested || (state.stopRequested = localStorage.getItem(STOP_KEY) === '1')
  const delay = (ms) => new Promise((r) => setTimeout(r, ms))
  const between = ([a, b]) => a + Math.random() * (b - a)
  const visible = (e) => e.offsetParent !== null
  const total = () => Object.values(state.deleted).reduce((a, b) => a + b, 0)
  const say = (m) => {
    state.status = m
    state.history.push(new Date().toLocaleTimeString() + ' ' + m)
    console.log('[IG Sanitize] ' + m)
    save()
  }
  const until = async (fn, n, ms) => {
    for (let i = 0; i < n; i++) {
      const v = fn()
      if (v) return v
      await delay(ms)
    }
    return null
  }
  const byText = (t) =>
    [...document.querySelectorAll('div, span, button')].find(
      (e) => e.innerText && e.innerText.trim() === t && visible(e),
    )
  const toggles = () => [...document.querySelectorAll('[aria-label="Toggle checkbox"]')]

  // The checkbox ignores clicks. Its nearest clickable parent is the row or tile.
  const itemOf = (t) => {
    let p = t.parentElement
    while (p) {
      if (p.getAttribute('role') === 'button' && getComputedStyle(p).pointerEvents === 'auto') return p
      p = p.parentElement
    }
    return null
  }

  // A repost with a note of yours shows the note as text on its tile
  const noted = (t) => {
    const i = itemOf(t)
    return Boolean(i && i.innerText.trim())
  }

  // Identify an item by label, text and thumbnail, to see later if it is really gone
  const nameOf = (i) =>
    (i.getAttribute('aria-label') || '').replace(/, \d+ of \d+/, '') + '|' + i.innerText.trim().slice(0, 150)
  const fileOf = (i) => {
    const g = i.querySelector('img')
    try {
      return g ? new URL(g.src).pathname.split('/').pop() : ''
    } catch (e) {
      return ''
    }
  }
  const keyOf = (i) => nameOf(i) + '|' + fileOf(i)
  const ticked = (t) =>
    [...t.querySelectorAll('div')].some((d) => (d.getAttribute('style') || '').includes('filled'))
  const count = () => {
    const m = document.body.innerText.match(/(\d+) selected/)
    return m ? +m[1] : 0
  }
  const dialogs = () =>
    [...document.querySelectorAll('[role="dialog"], [role="alert"]')].filter(
      (d) => d.innerText && d.innerText.trim(),
    )
  const bad = () =>
    ERR.test(
      dialogs()
        .map((d) => d.innerText)
        .join('\n') + (toggles().length || byText('Select') ? '' : document.body.innerText),
    )

  // The page holds more than one Delete element; only one accepts clicks
  const delBtn = () =>
    [...document.querySelectorAll('[aria-label="Delete"]')].find(
      (b) => getComputedStyle(b).pointerEvents === 'auto' && visible(b),
    )
  const confirmBtn = () => {
    for (const d of dialogs())
      for (const b of d.querySelectorAll('button, [role="button"]'))
        if (b.innerText && b.innerText.trim() === 'Delete') return b
    return null
  }
  const onTab = (t) => location.pathname.includes('/your_activity/interactions/' + t)
  const openTab = async (t) => {
    if (onTab(t)) return true
    const c = byText('Cancel')
    if (c) {
      c.click()
      await delay(1500)
    }
    const a = document.querySelector('a[href*="/your_activity/interactions/' + t + '"]')
    if (!a) return false
    a.click()
    const ok = await until(() => onTab(t), 20, 500)
    await delay(5000)
    return Boolean(ok)
  }
  const selectMode = async () => {
    await until(() => byText('Select') || byText('Cancel') || bad(), 60, 1000)
    if (bad()) throw new Error('Instagram showed an error')
    const s = byText('Select')
    if (s && !toggles().length) {
      s.click()
      await delay(between([1500, 4000]))
    }
    await until(() => toggles().length, 20, 1000)
  }
  // The list scrolls inside its own box, not with the page
  const listBox = () => {
    let el = toggles()[0]
    while (
      el &&
      !(el.scrollHeight > el.clientHeight + 50 && /(auto|scroll)/.test(getComputedStyle(el).overflowY))
    )
      el = el.parentElement
    return el || document.scrollingElement
  }

  // Scroll until `want` items are loaded, or three scrolls in a row load nothing new
  const load = async (want) => {
    let same = 0,
      last = -1
    while (same < 3 && toggles().length < want) {
      const n = toggles().length
      if (!n) return
      same = n === last ? same + 1 : 0
      last = n
      const box = listBox()
      box.scrollTop = box.scrollHeight
      await delay(between([2000, 3500]))
    }
  }

  // Delete one batch, then load the list again and count what is really gone
  const batch = async (target) => {
    if (!(await openTab(target))) throw new Error('could not open ' + target)
    await selectMode()
    await load(LOOKAHEAD)
    const all = toggles()
    if (!all.length) return null
    state.loaded = all.length
    let list = all.filter((t) => {
      const i = itemOf(t)
      return i && (tries[keyOf(i)] || 0) < MAX_TRIES
    })
    if (target === 'reposts') {
      const n = list.filter(noted)
      state.notedSeen = n.length
      list = n.concat(list.filter((t) => !n.includes(t)))
    }
    if (!list.length) return null
    const size = Math.round(between(BATCH_SIZE)),
      sent = []
    for (const t of list) {
      if (stopping() || count() >= size) break
      const i = itemOf(t)
      if (!i || ticked(t)) continue
      i.scrollIntoView({ block: 'center' })
      await delay(150)
      const k = { key: keyOf(i), name: nameOf(i) },
        before = count()
      i.click()
      await delay(between(TICK_DELAY_MS))
      if (count() > before) sent.push(k)
    }
    if (stopping()) return { gone: 0, sent: 0, left: 0 }
    const n = count(),
      d = n && delBtn()
    if (!d) throw new Error('nothing selected, or no Delete button')
    if (!onTab(target)) throw new Error('left the ' + target + ' tab')
    d.click()
    const c = await until(confirmBtn, 20, 300)
    if (!c) throw new Error('no confirm button')
    await delay(between([800, 2500]))
    if (!onTab(target)) throw new Error('left the ' + target + ' tab')
    c.click()
    await delay(2000)
    const ok = await until(() => bad() || (!confirmBtn() && count() === 0 && !delBtn()), 180, 500)
    if (bad()) throw new Error('Instagram showed an error after sending ' + n)
    if (!ok) throw new Error('list did not come back after sending ' + n)
    await delay(8000)
    await selectMode()
    await load(all.length)
    const now = toggles().map(itemOf).filter(Boolean),
      keys = new Set(now.map(keyOf)),
      blank = new Set(now.filter((i) => !fileOf(i)).map(nameOf))
    const left = sent.filter((k) => keys.has(k.key) || blank.has(k.name))
    for (const k of left) tries[k.key] = (tries[k.key] || 0) + 1
    localStorage.setItem(TRIES_KEY, JSON.stringify(tries))
    state.stuck = Object.values(tries).filter((v) => v >= MAX_TRIES).length
    return { gone: n - left.length, sent: n, left: left.length, checked: now.length }
  }

  const rest = async (ms) => {
    const end = Date.now() + ms
    state.nextBatchAt = new Date(end).toLocaleTimeString()
    while (Date.now() < end && !stopping()) {
      save()
      await delay(1000)
    }
    state.nextBatchAt = null
  }

  const run = async () => {
    state.running = true
    save()
    const hb = setInterval(save, 5000)
    let left = TARGETS.slice(),
      first = true,
      zero = 0
    try {
      while (left.length && !stopping()) {
        if (total() >= MAX_ITEMS) {
          say('reached limit')
          break
        }
        const t = first ? left[0] : left[Math.floor(Math.random() * left.length)]
        first = false
        const r = await batch(t)
        if (stopping()) break
        if (!r) {
          left = left.filter((x) => x !== t)
          say('nothing more to try in ' + t + '. Reload the page to confirm')
          continue
        }
        state.deleted[t] = (state.deleted[t] || 0) + r.gone
        say(
          t +
            ': sent ' +
            r.sent +
            ', gone ' +
            r.gone +
            ', still there ' +
            r.left +
            ', list loaded before ' +
            state.loaded +
            ' after ' +
            r.checked,
        )
        zero = r.gone ? 0 : zero + 1
        if (zero >= 3) throw new Error('three batches in a row removed nothing')
        await rest(between(REST_MS))
      }
      if (stopping()) say('paused')
    } catch (e) {
      say('STOPPED: ' + e.message)
    } finally {
      clearInterval(hb)
      state.running = false
      save()
    }
  }
  window.igSanitize = {
    state,
    stop: () => {
      state.stopRequested = true
    },
  }
  run()
})()
