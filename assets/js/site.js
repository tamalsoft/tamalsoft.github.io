// Tamal Soft site: wrong addresses, mobile menu, language menu, the home slideshow, the moving picture of "How we work",
// a project's film and pictures, ad-source tracking and the request form.
// No dependencies.
(() => {
  'use strict'

  /* A wrong address. GitHub Pages has one 404 page for the whole site, in Uzbek: go on to the one in the address's
     language. /uz/… is the Uzbek page written with its language, so try it without. */
  if (document.querySelector('[data-not-found]')) {
    const [, lang, rest] = location.pathname.match(/^\/(uz|ru|en)\/+(.*)$/) ?? []
    if (lang === 'uz') location.replace(`/${rest}`)
    else if (lang && lang !== document.documentElement.lang) location.replace(`/${lang}/404.html`)
  }

  /* Mobile menu */
  const header = document.querySelector('[data-header]')
  const menuButton = document.querySelector('[data-menu]')
  if (header && menuButton) {
    const setOpen = (open) => {
      header.toggleAttribute('data-open', open)
      menuButton.setAttribute('aria-expanded', String(open))
    }
    menuButton.addEventListener('click', () => setOpen(!header.hasAttribute('data-open')))
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && header.hasAttribute('data-open')) { setOpen(false); menuButton.focus() }
    })
    header.querySelectorAll('.site-nav a').forEach((a) => a.addEventListener('click', () => setOpen(false)))
    matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setOpen(false) })
  }

  /* Language menu (a <details>, so it opens without scripts too): closes on Escape, on a click elsewhere
     and when focus leaves it. */
  const langMenu = document.querySelector('[data-lang-menu]')
  if (langMenu) {
    const close = () => langMenu.removeAttribute('open')
    document.addEventListener('click', (e) => { if (langMenu.open && !langMenu.contains(e.target)) close() })
    langMenu.addEventListener('focusout', (e) => { if (e.relatedTarget && !langMenu.contains(e.relatedTarget)) close() })
    langMenu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && langMenu.open) { e.stopPropagation(); close(); langMenu.querySelector('summary').focus() }
    })
  }

  /* Home slideshow. The active tab's bar is a CSS animation: when it ends, the next slide comes, so pausing the
     animation pauses the slideshow. It waits while the mouse is over it, while keyboard focus is in it and while it
     is off screen; the pause button stops it for good, and with reduced motion it never turns by itself. */
  const showcase = document.querySelector('[data-showcase]')
  if (showcase) {
    const slides = [...showcase.querySelectorAll('.showcase-slide')]
    const tabs = [...showcase.querySelectorAll('[data-slide]')]
    const toggle = showcase.querySelector('[data-showcase-toggle]')
    const stillMotion = matchMedia('(prefers-reduced-motion: reduce)')
    const holds = new Set()
    let current = 0
    let stopped = stillMotion.matches

    const update = () => {
      showcase.toggleAttribute('data-stopped', stopped)
      showcase.toggleAttribute('data-paused', stopped || holds.size > 0)
      const label = stopped ? toggle.dataset.play : toggle.dataset.pause
      toggle.setAttribute('aria-label', label)
      toggle.title = label
      // Announce slide changes only when they come from the visitor, never while they turn by themselves.
      showcase.querySelector('.showcase-slides').setAttribute('aria-live', stopped ? 'polite' : 'off')
    }
    const hold = (why, on) => { if (on) holds.add(why); else holds.delete(why); update() }
    const show = (i) => {
      current = (i + slides.length) % slides.length
      slides.forEach((slide, n) => { slide.classList.toggle('is-active', n === current); slide.inert = n !== current })
      tabs.forEach((tab, n) => tab.setAttribute('aria-current', String(n === current)))
    }

    tabs.forEach((tab, n) => tab.addEventListener('click', () => show(n)))
    showcase.querySelector('[data-showcase-next]').addEventListener('click', () => show(current + 1))
    toggle.addEventListener('click', () => { stopped = !stopped; update() })
    showcase.addEventListener('animationend', (e) => {
      if (e.animationName === 'showcase-fill' && !stopped) show(current + 1)
    })
    showcase.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold('mouse', true) })
    showcase.addEventListener('pointerleave', () => hold('mouse', false))
    showcase.addEventListener('focusin', (e) => hold('focus', e.target.matches(':focus-visible')))
    showcase.addEventListener('focusout', (e) => { if (!showcase.contains(e.relatedTarget)) hold('focus', false) })
    new IntersectionObserver(([entry]) => {
      hold('away', !entry.isIntersecting)
      // The other slides' pictures are loaded once the first can be seen, not with the page.
      if (entry.isIntersecting) showcase.querySelectorAll('img[data-srcset]').forEach((img) => { img.srcset = img.dataset.srcset; delete img.dataset.srcset })
    }, { threshold: 0.2 }).observe(showcase)
    stillMotion.addEventListener('change', (e) => { if (e.matches) { stopped = true; update() } })
    showcase.querySelector('[data-showcase-controls]').hidden = false
    update()
  }

  /* The stone that goes through the steps of "How we work": loaded only when its place comes near. With reduced motion it
     has no place, so nothing is loaded, and every step shows its own still picture (site.css). */
  const steps = document.querySelector('[data-process]')
  if (steps) {
    new IntersectionObserver(([entry], watch) => {
      if (!entry.isIntersecting) return
      watch.disconnect()
      import(new URL(steps.dataset.process, document.baseURI)).then(({ start }) => start(steps)).catch(() => steps.classList.add('is-still'))
    }, { rootMargin: '800px 0px' }).observe(steps.querySelector('.process-stage'))
  }

  /* A project's short film. The still picture stays until the video plays, and the video is loaded only when half of it
     is in sight. It plays once, without sound, and rests on its last picture; it waits while it is out of sight or
     another picture is shown. With reduced motion or data saving it starts only when asked. */
  const filmPlayer = (film) => {
    const video = film.querySelector('video')
    const button = film.querySelector('.film-button')
    let stopped = matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(navigator.connection?.saveData)
    let seen = false

    const update = () => {
      const label = stopped ? button.dataset.play : button.dataset.pause
      film.toggleAttribute('data-stopped', stopped)
      button.setAttribute('aria-label', label)
      button.title = label
      if (stopped || !seen || document.hidden || !film.closest('.is-active')) { video.pause(); return }
      if (!video.src) video.src = video.dataset.src
      video.play().catch((e) => { if (e.name !== 'AbortError') stop() }) // AbortError: paused again before it began
    }
    const stop = () => { stopped = true; update() }

    button.addEventListener('click', () => { stopped = !stopped; seen = true; update() })
    video.addEventListener('playing', () => film.classList.add('is-playing'))
    video.addEventListener('ended', stop)
    document.addEventListener('visibilitychange', update)
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { seen = entry.intersectionRatio >= 0.5; update() }, { threshold: 0.5 }).observe(film)
    }
    button.hidden = false
    update()
    return update
  }

  /* A project's pictures. Pointing at a small one, or moving to it with the keyboard, shows it big; a click or a tap
     keeps it there. The arrow keys go through them, and so does a swipe over the big one. */
  const gallery = document.querySelector('[data-gallery]')
  if (gallery) {
    const stage = gallery.querySelector('.gallery-stage')
    const row = gallery.querySelector('.gallery-picks')
    const items = [...stage.querySelectorAll('.gallery-item')]
    const picks = [...row.querySelectorAll('.pick')]
    const film = stage.querySelector('.shot-film')
    const updateFilm = film ? filmPlayer(film) : () => {}
    let kept = 0
    let pointed // waits a moment, so a mouse only passing by loads nothing

    const show = (i) => {
      if (!items[i].classList.contains('is-seen')) {
        // The small picture is here already: it stands in until the big file has loaded.
        const small = picks[i].querySelector('img').currentSrc
        if (small) items[i].querySelector('img').style.backgroundImage = `url("${small}")`
        items[i].classList.add('is-seen')
      }
      items.forEach((item, n) => item.classList.toggle('is-active', n === i))
      updateFilm()
    }
    const keep = (i) => {
      kept = i
      picks.forEach((pick, n) => pick.setAttribute('aria-current', String(n === i)))
      show(i)
    }
    const beside = (i, step) => (i + step + picks.length) % picks.length

    picks.forEach((pick, i) => {
      pick.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return
        clearTimeout(pointed)
        pointed = setTimeout(show, 80, i)
      })
      pick.addEventListener('focus', () => { if (pick.matches(':focus-visible')) show(i) })
      pick.addEventListener('click', () => {
        clearTimeout(pointed)
        keep(i)
        stage.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      })
      pick.addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
        if (!step) return
        e.preventDefault()
        picks[beside(i, step)].focus()
      })
    })
    row.addEventListener('pointerleave', () => { clearTimeout(pointed); show(kept) })
    row.addEventListener('focusout', (e) => { if (!row.contains(e.relatedTarget)) show(kept) })

    let start = null
    stage.addEventListener('touchstart', (e) => {
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01 // then a finger moves over the enlarged page
      start = e.touches.length === 1 && !zoomed ? e.touches[0] : null
    }, { passive: true })
    stage.addEventListener('touchend', (e) => {
      if (!start) return
      const x = e.changedTouches[0].clientX - start.clientX
      const y = e.changedTouches[0].clientY - start.clientY
      start = null
      if (Math.abs(x) > 40 && Math.abs(x) > 2 * Math.abs(y)) keep(beside(kept, x < 0 ? 1 : -1))
    }, { passive: true })
  }

  /* Ad source: the first landing's utm_* / ref, kept for this visit and sent with the form. */
  const TRACK_KEY = 'tamalsoft.source'
  const TRACK_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref']
  const params = new URLSearchParams(location.search)
  try {
    if (!sessionStorage.getItem(TRACK_KEY) && TRACK_FIELDS.some((k) => params.has(k))) {
      const source = {}
      TRACK_FIELDS.forEach((k) => { if (params.get(k)) source[k] = params.get(k).slice(0, 100) })
      sessionStorage.setItem(TRACK_KEY, JSON.stringify(source))
    }
  } catch { /* storage disabled: tracking is optional */ }
  const trackedSource = () => {
    try { return JSON.parse(sessionStorage.getItem(TRACK_KEY) || '{}') } catch { return {} }
  }

  /* The contact page without the form: the Telegram message names the service the visitor comes from. */
  const service = params.get('service')
  const chat = document.querySelector('a[data-messages]')
  const message = chat && JSON.parse(chat.dataset.messages)[service]
  if (message) chat.href += `?text=${encodeURIComponent(message)}`

  /* Request form */
  const form = document.querySelector('[data-lead-form]')
  if (!form) return
  const text = JSON.parse(form.dataset.messages)
  const status = form.querySelector('.form-status')
  const submit = form.querySelector('button[type="submit"]')
  const submitLabel = submit.textContent

  if (service && form.service.querySelector(`option[value="${CSS.escape(service)}"]`)) form.service.value = service

  const phoneDigits = (value) => value.replace(/\D/g, '')
  const checks = {
    name: (v) => (v.trim().length >= 2 ? '' : text.required),
    phone: (v) => {
      const d = phoneDigits(v)
      if (!d) return text.required
      return d.length === 9 || (d.length >= 11 && d.length <= 15) ? '' : text.badPhone
    },
    message: (v) => (v.trim().length >= 3 ? '' : text.required),
  }

  const showError = (field, message) => {
    const input = form.elements[field]
    const error = form.querySelector(`#f-${field}-error`)
    input.setAttribute('aria-invalid', String(Boolean(message)))
    const describedBy = (input.getAttribute('aria-describedby') || '').split(' ').filter((id) => id && id !== error.id)
    if (message) describedBy.push(error.id)
    input.setAttribute('aria-describedby', describedBy.join(' '))
    error.textContent = message
    error.hidden = !message
  }

  const validate = () => {
    let firstInvalid = null
    for (const [field, check] of Object.entries(checks)) {
      const message = check(form.elements[field].value)
      showError(field, message)
      if (message && !firstInvalid) firstInvalid = form.elements[field]
    }
    return firstInvalid
  }

  // Re-check a field once the person has left it, and as they fix it.
  for (const field of Object.keys(checks)) {
    const input = form.elements[field]
    input.addEventListener('blur', () => { if (input.value) showError(field, checks[field](input.value)) })
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') showError(field, checks[field](input.value)) })
  }

  const showStatus = (state, title, body, withTelegram) => {
    status.hidden = false
    status.dataset.state = state
    status.replaceChildren()
    const h = document.createElement('h3')
    h.textContent = title
    const p = document.createElement('p')
    p.textContent = body
    status.append(h, p)
    if (withTelegram) {
      const a = document.createElement('a')
      a.className = 'btn btn-primary'
      a.href = 'https://t.me/tamalsoft_bot?start=site_form'
      a.textContent = 'Telegram: @tamalsoft_bot'
      status.append(a)
    }
    status.tabIndex = -1
    status.focus()
  }

  const setBusy = (busy) => {
    submit.disabled = busy
    submit.textContent = busy ? text.sending : submitLabel
    form.setAttribute('aria-busy', String(busy))
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    const invalid = validate()
    if (invalid) { invalid.focus(); return }

    const data = Object.fromEntries(new FormData(form))
    const payload = {
      ...trackedSource(),
      name: data.name.trim(),
      phone: data.phone.trim(),
      service: data.service,
      message: data.message.trim(),
      website: data.website || '',
      lang: form.dataset.lang,
      page: location.pathname,
    }

    setBusy(true)
    try {
      const response = await fetch(form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json().catch(() => ({}))
      if (response.ok && result.ok) {
        form.toggleAttribute('data-done', true)
        showStatus('ok', text.okTitle, text.okText.replace('{number}', result.number || '—'), false)
        return
      }
      if (response.status === 400 && result.errors) {
        let first = null
        for (const field of Object.keys(result.errors)) {
          if (!checks[field]) continue
          showError(field, field === 'phone' ? text.badPhone : text.required)
          first = first || form.elements[field]
        }
        if (first) { first.focus(); return }
      }
      showStatus('fail', text.failTitle, response.status === 429 ? text.tooMany : text.failText, true)
    } catch {
      showStatus('fail', text.failTitle, text.failText, true)
    } finally {
      setBusy(false)
    }
  })
})()
