// Light or dark theme. Loaded in <head> without defer, so a page is never drawn in the wrong theme first:
// the visitor's saved choice, else the system's (and it follows the system until they choose).
// The header button [data-theme-toggle] switches it and saves the choice. No dependencies.
(() => {
  'use strict'
  const KEY = 'tamalsoft.theme'
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  const barColor = { light: '#FFFFFF', dark: '#0B2036' } // the phone's browser bar, as the <meta name="theme-color"> tags

  const saved = () => {
    try {
      const value = localStorage.getItem(KEY)
      return value === 'light' || value === 'dark' ? value : null
    } catch { return null } // storage blocked: follow the system
  }
  const current = () => saved() ?? (system.matches ? 'dark' : 'light')

  const apply = (theme) => {
    root.dataset.theme = theme
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => { meta.content = barColor[theme] })
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => button.setAttribute('aria-pressed', String(theme === 'dark')))
  }

  apply(current())
  system.addEventListener('change', () => apply(current()))
  document.addEventListener('DOMContentLoaded', () => apply(current())) // the button exists now
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-theme-toggle]')) return
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem(KEY, next) } catch { /* not saved: still switches for this page */ }
    apply(next)
  })
})()
