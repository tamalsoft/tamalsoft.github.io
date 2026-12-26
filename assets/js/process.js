// Moves the stone of "How we work" (stone.js): p goes from 0, the first step, to 4, the last. site.js loads this file
// when the section comes near.
//   computer: the stone is where the mouse is, and the work on it follows at once, however fast the hand is; before the
//             mouse comes, it goes through slowly once by itself. Its light and view follow the mouse a little.
//   phone, tablet: the picture stays under the header while the steps scroll by beneath it, and scrolling moves it.
// When the hand stops, the stone goes over the nearest step and that step is finished. Nothing runs while nothing moves.
const { momentAt, stone, travel } = await import(`./stone.js${new URL(import.meta.url).search}`)

const BEFORE = -0.35 // it begins a moment before the first step: the flake is struck off when the stone is first seen
const ALONE = 0.5 // steps a second it goes by itself
const REST = 160 // ms without a movement: the hand has stopped
const clamp = (x, max = 1, min = 0) => Math.min(max, Math.max(min, x))

export async function start(section) {
  const stage = section.querySelector('.process-stage')
  const object = stage.querySelector('.process-object')
  const canvas = stage.querySelector('canvas')
  const words = stage.querySelector('.process-words')
  const list = section.querySelector('.steps')
  const steps = [...list.children]
  const last = steps.length - 1
  const wide = matchMedia('(min-width: 1024px)')

  let picture = null
  const begin = async () => {
    try { picture = await stone(canvas) } catch { picture = null }
    section.classList.toggle('is-still', !picture) // the browser cannot draw it: every step shows its own still picture
    return Boolean(picture)
  }
  if (!(await begin())) return

  let now = BEFORE // the moment shown
  let goal = BEFORE // the moment to show
  let alone = false // it goes by itself, and is this far:
  let run = BEFORE
  let led = false // the hand is moving
  let target = 0 // where the stone belongs, in steps: at the moving mouse, over a step when it rests
  let slip = 0 // how far it is from there after a change from one to the other; soon nothing
  let haste = 0 // how much of the flying about is left out, because the work is being caught up with
  let look = [0, 0] // where the mouse is from the stone
  let lookGoal = [0, 0]
  let touched = false
  let seen = false
  let frame = 0
  let before = 0
  let rest = 0
  let sharp = Math.min(2, window.devicePixelRatio || 1)
  let slow = 0

  /** By itself it takes a short rest at every step. */
  const settled = (x) => { const i = Math.floor(x), k = clamp((x - i - 0.12) / 0.76); return x <= 0 ? x : i + k * k * (3 - 2 * k) * 0.5 + k * 0.5 }
  /** Where `value` is between the steps' own places, as a number of steps. */
  const between = (value, places) => {
    const i = places.findIndex((place, n) => n > 0 && value < place)
    return i < 0 ? last : clamp(i - 1 + (value - places[i - 1]) / (places[i] - places[i - 1]), last)
  }
  let middles = [] // of the steps, across

  const measure = () => {
    const width = wide.matches ? 760 : stage.clientWidth
    if (!width || !picture) return
    const unit = wide.matches ? 62 : Math.round(56 * Math.min(1, width / 390)) // half the finished stone, in px
    middles = steps.map((step) => step.offsetLeft + step.offsetWidth / 2 - list.offsetLeft)
    const [first, second] = middles
    picture.resize({ width, height: wide.matches ? 440 : 264, ratio: sharp, scale: unit, end: wide.matches ? 62 : 37, base: wide.matches ? 62 : 46, step: wide.matches ? (second - first) / unit : 3.6 })
    object.style.setProperty('--unit', `${unit}px`)
  }
  const whereItIs = () => (alone || !wide.matches ? travel(now) : clamp(target + slip, last))
  const show = () => {
    if (!stage.clientWidth || !picture) return
    const place = whereItIs(), near = 1 - clamp((Math.abs(place - travel(now)) - 0.25) / 0.35)
    picture.draw(now, { place, haste, near, look })
    if (wide.matches) {
      const i = Math.min(last - 1, Math.floor(place))
      object.style.setProperty('--x', `${middles[i] + (middles[i + 1] - middles[i]) * (place - i)}px`)
    }
    words.style.opacity = near * clamp((now - 0.86) / 0.1) * clamp((1.14 - now) / 0.1)
    const step = Math.max(0, Math.round(alone ? now : target))
    steps.forEach((el, n) => el.classList.toggle('is-now', n === step))
  }
  const refresh = () => { measure(); show() }

  const tick = (time) => {
    const passed = time - before, seconds = Math.min(0.1, passed / 1000)
    before = time
    // Too much for this device: fewer dots, it looks nearly the same
    slow = passed > 30 && passed < 250 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 12 && sharp > 0.75) { sharp = Math.max(0.75, sharp * 0.7); slow = 0; measure() }
    if (alone) {
      run = clamp(run + ALONE * seconds, last, BEFORE)
      goal = settled(run)
      if (run === last) { alone = false; target = last; slip = 0 }
    }
    const way = goal - now, most = Math.max(1.6, 9 * Math.abs(way)) * seconds // steps: all five are caught up with in 0.4 s, one can still be seen
    now = Math.abs(way) <= most ? goal : now + Math.sign(way) * most
    haste = Number.isInteger(now) ? 0 : Math.max(haste, clamp((most / seconds - 2.5) / 4)) // at a step everything lies where it fell
    slip = Math.abs(slip) < 0.002 ? 0 : slip * Math.exp(-14 * seconds)
    look = look.map((v, i) => (Math.abs(lookGoal[i] - v) < 0.004 ? lookGoal[i] : v + (lookGoal[i] - v) * (1 - Math.exp(-5 * seconds))))
    show()
    frame = now === goal && !alone && !slip && look.every((v, i) => v === lookGoal[i]) ? 0 : requestAnimationFrame(tick)
  }
  const wake = () => {
    if (frame || !seen || !picture) return
    before = performance.now()
    frame = requestAnimationFrame(tick)
  }
  /** The hand is at `to`: the stone is there while the hand moves, and over the nearest step when it stops. */
  const lead = (to, moving) => {
    const next = moving ? to : Math.round(to)
    if (alone || moving !== led) slip = whereItIs() - next
    if (wide.matches) lookGoal[0] = clamp((to - next) * 1.5, 1, -1)
    alone = false
    led = moving
    target = next
    goal = momentAt(next)
    wake()
  }
  const hand = (to) => { lead(to, true); clearTimeout(rest); rest = setTimeout(lead, REST, to, false) }

  section.addEventListener('pointermove', (e) => {
    if (!wide.matches || e.pointerType === 'touch') return
    touched = true
    lookGoal[1] = clamp((stage.getBoundingClientRect().bottom - 150 - e.clientY) / 200, 1, -1)
    hand(between(e.clientX - list.getBoundingClientRect().left, middles))
  })
  section.addEventListener('pointerleave', () => { lookGoal = [0, 0]; wake() })
  const scrolled = () => {
    if (wide.matches) return
    const under = stage.offsetHeight + parseFloat(getComputedStyle(stage).top) - list.getBoundingClientRect().top // how far the steps have gone under the picture
    if (seen || under > 0) hand(under <= 0 ? 0 : between(under, steps.map((step) => step.offsetTop - steps[0].offsetTop)))
  }
  addEventListener('scroll', scrolled, { passive: true })
  new ResizeObserver(() => { refresh(); if (seen) scrolled() }).observe(list)
  new MutationObserver(show).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (!seen) { cancelAnimationFrame(frame); frame = 0; return }
    if (entry.intersectionRatio >= 0.6 && goal === BEFORE) { if (wide.matches && !touched) alone = true; else lead(0, false) }
    wake()
  }, { threshold: [0, 0.6] }).observe(stage)

  // A phone may take the drawing away from a page in the background, and give it back later
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); picture = null; cancelAnimationFrame(frame); frame = 0 })
  canvas.addEventListener('webglcontextrestored', async () => { if (await begin()) { refresh(); wake() } })

  refresh()
  section.classList.add('is-ready')
}
