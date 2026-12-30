/**
 * IG Sanitize: clear your Meta ad interests and turn off ad tracking settings
 *
 * Presses the same buttons you would in Meta's Accounts Center, and makes no
 * network requests of its own. Your choices apply to every profile in the same
 * Accounts Center.
 *
 * 1. Log in on a desktop browser and open
 *    https://accountscenter.instagram.com/ads/
 * 2. Set the options below to true or false.
 * 3. Open the console (Chrome: Ctrl+Shift+J, or Cmd+Option+J on a Mac).
 * 4. Paste this whole file, press Enter, and keep the tab in front.
 *
 * Pause:   metaPrivacy.stop()
 * Status:  metaPrivacy.state
 *
 * @license MIT
 */
;(() => {
  const CLEAR_AD_CATEGORIES = true // remove everything under "Categories used to reach you"
  const BLOCK_OTHER_BUSINESSES = true // do not let Meta use "Activity from other businesses"
  const BLOCK_ADS_IN_OTHER_APPS = true // no ads from Meta in other companies' apps
  const BLOCK_ADS_ABOUT_META = true // do not use your activity for ads about Meta elsewhere
  const BLOCK_ADVERTISER_LISTS = true // block each advertiser that has you on a list. The slow one
  const GAP_MS = [800, 1600] // pause after each click

  if (location.hostname !== 'accountscenter.instagram.com' || !location.pathname.startsWith('/ads')) {
    throw new Error('open https://accountscenter.instagram.com/ads/ first')
  }
  if (window.metaPrivacy && window.metaPrivacy.state.running) return
  const state = {
    running: false,
    stopRequested: false,
    categories: 0,
    settings: [],
    advertisers: 0,
    found: 0,
    skipped: [],
    status: 'idle',
  }
  const say = (m) => {
    state.status = m
    console.log('[Meta privacy] ' + m)
  }
  const delay = (ms) => new Promise((r) => setTimeout(r, ms))
  const gap = () => delay(GAP_MS[0] + Math.random() * (GAP_MS[1] - GAP_MS[0]))
  const until = async (fn, tries = 30) => {
    for (let i = 0; i < tries; i++) {
      const found = fn()
      if (found) return found
      await delay(300)
    }
    return null
  }
  const missing = (name) => new Error('could not find "' + name + '". Meta may have changed the page')
  const text = (e) =>
    e.innerText
      .replace(/\s+/g, ' ')
      .replace(/\u2019/g, "'")
      .trim()
  const label = (e) => e.getAttribute('aria-label') || text(e)
  // Covered copies of earlier screens stay in the page, so check that an element is really on top.
  const onTop = (e) => {
    e.scrollIntoView({ block: 'center' })
    const r = e.getBoundingClientRect()
    if (!r.width || !r.height) return false
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return Boolean(hit) && (e.contains(hit) || hit.contains(e))
  }
  const CLICKABLE = '[role="button"], [role="tab"], [role="link"], button, a, label'
  const find = (test) => [...document.querySelectorAll(CLICKABLE)].find((e) => test(label(e)) && onTop(e))
  const press = async (test, name, tries) => {
    const e = await until(() => find(test), tries)
    if (!e) throw missing(name)
    e.click()
    await gap()
  }
  const closeDialogs = async () => {
    for (let i = 0; i < 5; i++) {
      const x = find((t) => t === 'Close')
      if (!x) return
      x.click()
      await gap()
    }
  }
  const openRow = async (name) => {
    await press((t) => t === 'Manage info', 'Manage info')
    await press((t) => t.startsWith(name), name)
  }

  const clearCategories = async () => {
    await openRow('Categories used to reach you')
    const all = await until(() => find((t) => t === 'View all'), 6)
    if (all) {
      all.click()
      await gap()
    }
    while (!state.stopRequested) {
      const b = await until(() => find((t) => t === 'Remove'), 8)
      if (!b) break
      b.click()
      state.categories++
      await gap()
    }
    await closeDialogs()
    say('ad categories removed: ' + state.categories)
  }

  const choose = async (row, option) => {
    await openRow(row)
    const choice = await until(() =>
      [...document.querySelectorAll('[role="dialog"] label')].find(
        (l) => text(l).startsWith(option) && onTop(l),
      ),
    )
    const input = choice && choice.querySelector('input[type="radio"]')
    if (!input) throw missing(option)
    const already = input.checked
    if (!already) {
      choice.click()
      await gap()
      // Some of these settings save at once, others need a Confirm press.
      const confirm = await until(() => find((t) => t === 'Confirm'), 4)
      if (confirm) {
        confirm.click()
        await gap()
      }
    }
    await closeDialogs()
    state.settings.push(row)
    say(row + ': ' + (already ? 'was already off' : 'turned off'))
  }

  const LIST = '/ads/audience_based_advertising/'
  const pathOf = (a) => new URL(a.href).pathname
  const goBack = async (done) => {
    for (let i = 0; i < 3 && !done(); i++) {
      await press((t) => t === 'Back', 'Back')
      await until(done, 10)
    }
    if (!done()) throw missing('the advertiser list')
  }
  const blockAdvertisers = async () => {
    await openRow('Audience-based advertising')
    const idOf = (a) => (pathOf(a).match(/^\/ads\/audience_based_advertising\/(\d+)\/?$/) || [])[1]
    const links = () =>
      [...document.querySelectorAll('[role="dialog"] a[href]')].filter(
        (a) => idOf(a) && a.getBoundingClientRect().height,
      )
    const onList = () => location.pathname === LIST && links().length > 0
    if (!(await until(onList))) return say('no advertisers listed')
    const done = new Set()
    const next = async () => {
      for (;;) {
        const a = links().find((l) => !done.has(idOf(l)))
        if (a) return a
        const before = links().length
        const more = find((t) => t === 'See more')
        if (!more) return null
        more.click()
        if (!(await until(() => links().length > before, 20))) return null
      }
    }
    for (let a; !state.stopRequested && (a = await next()); ) {
      const id = idOf(a),
        name = text(a)
      state.found = Math.max(state.found, links().length)
      done.add(id)
      a.scrollIntoView({ block: 'center' })
      a.click()
      const own = LIST + id + '/'
      const reasons = () =>
        location.pathname === own &&
        [...document.querySelectorAll('[role="dialog"] a[href]')]
          .map(pathOf)
          .filter((p) => p.startsWith(own) && p !== own)
      const paths = await until(() => {
        const r = reasons()
        return r && r.length && r
      }, 20)
      let blocked = 0
      for (const p of new Set(paths || [])) {
        const r = await until(() =>
          [...document.querySelectorAll('[role="dialog"] a[href]')].find((l) => pathOf(l) === p && onTop(l)),
        )
        if (!r) continue
        r.click()
        await until(() => location.pathname === p && find((t) => t === "Don't allow" || t === 'Allow'), 20)
        for (let b, i = 0; i < 5 && (b = find((t) => t === "Don't allow")); i++) {
          b.click()
          await until(() => !b.isConnected || text(b) !== "Don't allow", 20)
          await gap()
        }
        if (find((t) => t === 'Allow') && !find((t) => t === "Don't allow")) blocked++
        await goBack(() => location.pathname === own)
      }
      if (blocked) state.advertisers++
      else state.skipped.push(name)
      await goBack(onList)
      if (state.advertisers % 10 === 0) say('advertisers blocked so far: ' + state.advertisers)
      await gap()
    }
    await closeDialogs()
    say('advertisers blocked: ' + state.advertisers + ', skipped: ' + state.skipped.length)
  }

  const run = async () => {
    state.running = true
    try {
      if (CLEAR_AD_CATEGORIES) await clearCategories()
      if (BLOCK_OTHER_BUSINESSES)
        await choose('Activity from other businesses', "Don't allow us to use this activity")
      if (BLOCK_ADS_IN_OTHER_APPS)
        await choose('Ads in other apps', "Don't allow us to show you ads in other apps")
      if (BLOCK_ADS_ABOUT_META) await choose('Ads about Meta', "Don't use my activity")
      if (BLOCK_ADVERTISER_LISTS) await blockAdvertisers()
      say(state.stopRequested ? 'paused' : 'done. Reload the page and check the settings')
    } catch (e) {
      say('STOPPED: ' + e.message)
    } finally {
      state.running = false
    }
  }
  window.metaPrivacy = {
    state,
    stop: () => {
      state.stopRequested = true
    },
  }
  run()
})()
