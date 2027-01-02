// Counts visits, clicks and devices for Tamal Soft's own statistics. No cookies. The visitor's browser keeps one thing: the day
// on which it was last counted. That day is never sent.
// Never sent: anything typed, phone numbers, whole addresses with what follows "?". Global Privacy Control is honoured.
//   <script defer src="/hisob.js" data-site="example.uz"></script>
// data-app: an app or a demo, where what people type can appear on the page: names inside tables and lists are not sent.
// data-hide="/certificates/": what follows this address is typed by people, so * is sent for it. data-private on an element:
// neither the names inside it are sent nor where its links lead.
// data-page: the page's name, for a page that is shown at any address (404). data-to: another collector, for tests.
(() => {
  'use strict'
  const { site, to: test, page: fixed, app, hide } = document.currentScript.dataset
  const to = test || 'https://hisob.tamalsoft.uz/c'
  const root = document.documentElement
  const host = location.hostname.replace(/^www\./, '')

  /* "Don't count this device": the panel sends the owner's browser here with #hisob=off. The site keeps that word and sends
     the browser back. Only a page of the collector's own domain may ask for it. */
  const KEY = 'hisob'
  const from = document.referrer ? new URL(document.referrer) : null
  const wish = /^#hisob=(off|on)$/.exec(location.hash)?.[1]
  if (wish && from && `.${from.hostname}`.endsWith(`.${new URL(to).hostname.split('.').slice(-2).join('.')}`)) {
    try { if (wish === 'off') localStorage.setItem(KEY, wish); else localStorage.removeItem(KEY) } catch { return }
    location.replace(`${from.origin}/#device=${site}:${wish}`)
    return
  }
  let off = false
  try { off = localStorage.getItem(KEY) === 'off' } catch { /* storage is closed: counted like everybody */ }
  if (off || navigator.globalPrivacyControl || navigator.webdriver || (!test && host !== site)) return

  /** An address without what names a person or a record: no query, and * for numbers and codes. */
  const plain = (path) => path.replace(/[^/]+/g, (part, at) => (path.slice(0, at) === hide || /^\d+$|\d{5}|^[\da-f-]{16,}$|@|%40/i.test(part) ? '*' : part)).slice(0, 120)
  const here = () => fixed || plain(location.hash.startsWith('#/') ? `${location.pathname}${location.hash.split('?')[0]}` : location.pathname)

  /* Devices. No device has a number: its browser keeps the day it was last counted, "2026-12-28" in Tashkent, and the first
     message of another day says what it is the first of: d(ay), w(eek), m(onth), e(ver). The server only adds that up. */
  const DAY = 'hisob-day'
  const weekOf = (day) => Math.floor((Date.parse(day) / 86_400_000 + 3) / 7) // from Monday
  const first = () => {
    try {
      const today = new Date(Date.now() + 18_000_000).toISOString().slice(0, 10), last = localStorage.getItem(DAY)
      if (last === today) return
      localStorage.setItem(DAY, today)
      return last ? `d${weekOf(last) === weekOf(today) ? '' : 'w'}${last.slice(0, 7) === today.slice(0, 7) ? '' : 'm'}` : 'dwme'
    } catch { /* it cannot remember: only its visits are counted */ }
  }

  const touch = matchMedia('(pointer: coarse)').matches
  const device = !touch ? 'computer' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet'
  const send = (event) => {
    try {
      navigator.sendBeacon(to, JSON.stringify({
        s: site,
        p: page,
        l: root.lang.slice(0, 2),
        t: root.dataset.theme || (root.classList.contains('dark') || matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
        d: device,
        w: innerWidth < 480 ? 's' : innerWidth < 1024 ? 'm' : innerWidth < 1440 ? 'l' : 'xl',
        z: Intl.DateTimeFormat().resolvedOptions().timeZone,
        f: event.k === 'time' ? undefined : first(),
        ...event,
      }))
    } catch { /* counting must never disturb the site */ }
  }

  /* Pages, also the ones that change without loading. The time is what the page was in sight and in use:
     every four minutes it is asked whether anything moved. */
  let page = ''
  let since = 0
  let used = true
  const query = new URLSearchParams(location.search)
  const isInside = from?.hostname.replace(/^www\./, '') === host
  let origin = {
    r: from && !isInside ? from.hostname : '',
    u: ['utm_source', 'utm_medium', 'utm_campaign'].map((name) => (query.get(name) ?? '').slice(0, 60)),
    // Was the site entered? Not when one of its own pages led here, and not when the page was loaded again or gone back to.
    e: !isInside && performance.getEntriesByType('navigation')[0]?.type === 'navigate' ? 1 : undefined,
  }
  const stop = () => {
    const seconds = Math.round((performance.now() - since) / 1000)
    if (since && seconds) send({ k: 'time', n: seconds })
    since = 0
  }
  const look = () => {
    if (document.hidden) return
    if (here() !== page) {
      if (page) stop()
      page = here()
      send({ k: 'page', n: app === undefined ? document.title.slice(0, 120) : '', ...origin })
      origin = {}
    }
    since ||= performance.now()
  }
  let soon
  const moved = () => { clearTimeout(soon); soon = setTimeout(look, 200) } // a page that sends on at once is not a page
  for (const name of ['pushState', 'replaceState']) {
    const change = history[name]
    history[name] = function (...args) { change.apply(this, args); moved() }
  }
  addEventListener('popstate', moved)
  addEventListener('hashchange', moved)
  for (const name of ['pointermove', 'pointerdown', 'scroll', 'keydown']) {
    addEventListener(name, () => { used = true; if (!document.hidden) since ||= performance.now() }, { capture: true, passive: true })
  }
  setInterval(() => {
    if (since) stop()
    if (used) look()
    used = false
  }, 240_000)
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : look()))
  addEventListener('pagehide', stop)
  addEventListener('pageshow', (e) => { if (e.persisted) { page = ''; look() } })
  look()

  /* Clicks: every button and link, with the words on it. What was typed is remembered here only, to leave it out. */
  const typed = new Set()
  addEventListener('change', ({ target }) => {
    if (!target.matches('textarea,input:not([type=radio],[type=checkbox])')) return
    for (const word of target.value.toLowerCase().split(/\s+/)) if (word.length > 2) typed.add(word)
  }, true)
  const words = (text) => {
    const line = (text ?? '').trim().split('\n')[0].replace(/\s+/g, ' ').replace(/\+?\d[\d\s()-]{5,}\d/g, '…').slice(0, 80)
    return [...typed].some((word) => line.toLowerCase().includes(word)) ? '' : line
  }
  const LIST = 'table,ul,ol,dl,[role=table],[role=grid],[role=list],[role=listbox],[data-private]'
  const nameOf = (el) => {
    if (el.closest('[data-private]')) return ''
    if (app !== undefined && el.closest(`nav,header,aside,[role=navigation],[role=tablist],[role=toolbar],[role=menu],${LIST}`)?.matches(LIST)) return ''
    return words(el.getAttribute('aria-label') || el.querySelector('h1,h2,h3,h4')?.innerText || el.innerText || el.title || el.querySelector('img[alt]')?.alt || (el.matches('input') ? el.value : ''))
  }
  const targetOf = (el) => {
    if (!el.href || typeof el.href !== 'string' || el.closest('[data-private]')) return ''
    const url = new URL(el.href)
    if (!url.protocol.startsWith('http')) return url.protocol // a phone number or an email stays here
    return `${url.host === location.host ? '' : url.host.replace(/^www\./, '')}${plain(url.pathname)}${plain(url.hash.split('?')[0])}`
  }
  const click = (e) => {
    const el = e.isTrusted && e.button < 2 && e.target.closest?.('a[href],button,summary,[role=button],[role=tab],[role=menuitem],input[type=submit],input[type=button],[data-stat]')
    if (!el) return
    clearTimeout(soon)
    look()
    const section = el.closest('section')
    send({
      k: 'click',
      n: nameOf(el),
      m: el.dataset.stat || (el.hreflang ? `lang-${el.hreflang}` : ''),
      a: targetOf(el),
      o: ['header', 'footer', 'dialog', 'nav', 'aside'].find((name) => el.closest(`${name},[role=${name}]`)) ?? '',
      g: section ? section.id || section.getAttribute('aria-labelledby') || '' : '',
      h: section && app === undefined ? words(section.querySelector('h1,h2')?.innerText) : '',
    })
  }
  addEventListener('click', click, true)
  addEventListener('auxclick', click, true) // the middle button opens a new tab
})()
