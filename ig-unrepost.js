/**
 * IG Sanitize: remove your own Instagram reposts
 *
 * Opens each post on your profile's Reposts tab and presses the Repost button
 * to undo it. It makes no network requests of its own.
 *
 * 1. Log in on a desktop browser and open your own Reposts tab:
 *    https://www.instagram.com/<your username>/reposts/
 * 2. Open the console (Chrome: Ctrl+Shift+J, or Cmd+Option+J on a Mac).
 * 3. Paste this whole file, press Enter, and keep the tab in front.
 *
 * Pause:   igUnrepost.stop()
 * Status:  igUnrepost.state
 *
 * @license MIT
 */
;(() => {
  const BATCH_SIZE = [20, 40] // reposts per batch
  const REST_MS = [240000, 420000] // rest between batches
  const GAP_MS = [1500, 5000] // pause between reposts
  const MAX_ITEMS = 500 // stop after this many

  const LIST = /^\/([^/]+)\/reposts\/?$/
  const STATUS_KEY = 'ig_unrepost_status'
  const STOP_KEY = 'ig_unrepost_stop'
  if (window.igUnrepost && window.igUnrepost.state.running) return
  if (!LIST.test(location.pathname)) throw new Error('open the Reposts tab on your own profile first')
  const listPath = location.pathname
  const old = JSON.parse(localStorage.getItem(STATUS_KEY) || 'null')
  if (old && old.running && Date.now() - old.beat < 180000) throw new Error('already running in another tab')
  localStorage.removeItem(STOP_KEY)

  const ERR =
    /something went wrong|please try again|try again later|we limit how often|action blocked|restrict certain activity|temporarily blocked/i
  const PAGE_ERR = /something went wrong|page could not be loaded|page couldn't load/i
  const state = {
    running: false,
    stopRequested: false,
    found: 0,
    removed: 0,
    alreadyOff: 0,
    failed: [],
    nextBatchAt: null,
    status: 'idle',
    history: [],
    beat: 0,
  }
  const done = new Set()
  const save = () => {
    state.beat = Date.now()
    localStorage.setItem(STATUS_KEY, JSON.stringify(state))
  }
  const stopping = () => state.stopRequested || (state.stopRequested = localStorage.getItem(STOP_KEY) === '1')
  const delay = (ms) => new Promise((r) => setTimeout(r, ms))
  const between = ([a, b]) => a + Math.random() * (b - a)
  const say = (m) => {
    state.status = m
    state.history.push(new Date().toLocaleTimeString() + ' ' + m)
    console.log('[IG Sanitize] reposts: ' + m)
    save()
  }
  const until = async (fn, tries, ms) => {
    for (let i = 0; i < tries; i++) {
      const v = fn()
      if (v) return v
      await delay(ms)
    }
    return null
  }

  const codeOf = (a) => (new URL(a.href).pathname.match(/\/(?:p|reel)\/([^/]+)/) || [])[1]
  const post = () =>
    [...document.querySelectorAll('[role="dialog"]')]
      .filter((d) => d.querySelector('svg[aria-label="Repost"]'))
      .pop()
  const tiles = () =>
    [...document.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]')].filter(
      (a) => !a.closest('[role="dialog"]') && codeOf(a),
    )
  const fresh = () => tiles().filter((a) => !done.has(codeOf(a)))
  const icon = () => {
    const d = post()
    return (
      d && [...d.querySelectorAll('svg[aria-label="Repost"]')].find((s) => s.getAttribute('width') === '24')
    )
  }
  // The button is a toggle, so only press it while the icon shows the check mark of an active repost.
  const isOn = (s) => s.innerHTML.includes('4.612-4.614')
  const alerts = () =>
    ERR.test(
      [...document.querySelectorAll('[role="alert"], [role="status"]')].map((e) => e.innerText).join('\n'),
    )
  const pageBroken = () =>
    PAGE_ERR.test(document.title) || (!post() && !tiles().length && PAGE_ERR.test(document.body.innerText))
  const guard = () => {
    if (alerts()) throw new Error('Instagram showed an error')
    if (pageBroken()) throw new Error('the page did not load')
  }

  const scrollList = async (visit) => {
    window.scrollTo(0, 0)
    await delay(800)
    let still = 0,
      last = -1
    while (still < 6 && !stopping()) {
      guard()
      const hit = visit()
      if (hit) return hit
      window.scrollBy(0, 700)
      await delay(900)
      still = window.scrollY === last ? still + 1 : 0
      last = window.scrollY
    }
    return null
  }
  // Load the whole list before removing anything: after removals Instagram often stops loading the next page.
  const loadAll = async () => {
    const seen = new Set()
    await scrollList(() => {
      tiles().forEach((a) => seen.add(codeOf(a)))
      state.found = seen.size
      save()
    })
    say('found ' + seen.size)
  }
  const nextTile = () => scrollList(() => fresh()[0])
  const close = async () => {
    const x = [...document.querySelectorAll('svg[aria-label="Close"]')].pop()
    const b = x && x.closest('[role="button"], button')
    if (b) b.click()
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    return until(() => !post() && location.pathname === listPath, 20, 300)
  }
  const removeOne = async (a) => {
    const code = codeOf(a)
    a.scrollIntoView({ block: 'center' })
    await delay(400)
    a.click()
    const s = await until(() => location.pathname.includes(code) && icon(), 30, 400)
    if (!s) {
      if (location.pathname !== listPath) await close()
      guard()
      return 'did not open'
    }
    await delay(between([800, 2000]))
    // The check mark can load a moment after the post opens.
    if (!(await until(() => icon() && isOn(icon()), 12, 500))) {
      await close()
      return 'off'
    }
    icon().closest('[role="button"], button').click()
    const off = await until(() => icon() && !isOn(icon()), 20, 300)
    await delay(1200)
    guard()
    const ok = off && icon() && !isOn(icon())
    if (!(await close())) throw new Error('could not close the post')
    return ok ? 'removed' : 'refused'
  }

  const run = async () => {
    state.running = true
    save()
    const beat = setInterval(save, 5000)
    let misses = 0,
      atEnd = false
    try {
      await loadAll()
      while (!atEnd && !stopping() && state.removed < MAX_ITEMS) {
        const size = Math.round(between(BATCH_SIZE))
        let n = 0
        while (n < size && !stopping() && state.removed < MAX_ITEMS) {
          const a = await nextTile()
          if (!a) {
            atEnd = !stopping()
            break
          }
          const code = codeOf(a),
            result = await removeOne(a)
          done.add(code)
          if (result === 'removed') {
            state.removed++
            n++
            misses = 0
          } else if (result === 'off') state.alreadyOff++
          else {
            state.failed.push(code + ' ' + result)
            if (++misses >= 5) throw new Error('five posts in a row could not be changed (' + result + ')')
          }
          save()
          await delay(between(GAP_MS))
        }
        say('batch: removed ' + n + ', total ' + state.removed)
        if (atEnd || stopping() || state.removed >= MAX_ITEMS) break
        const end = Date.now() + between(REST_MS)
        state.nextBatchAt = new Date(end).toLocaleTimeString()
        while (Date.now() < end && !stopping()) await delay(1000)
        state.nextBatchAt = null
      }
      say(
        (stopping() ? 'paused' : atEnd ? 'end of the list' : 'reached MAX_ITEMS') +
          ', removed ' +
          state.removed +
          ', failed ' +
          state.failed.length +
          '. Reload the page: if reposts are left, run it again',
      )
    } catch (e) {
      say('STOPPED: ' + e.message + '. Removed ' + state.removed)
    } finally {
      clearInterval(beat)
      state.running = false
      save()
    }
  }
  window.igUnrepost = {
    state,
    stop: () => {
      state.stopRequested = true
    },
  }
  run()
})()
