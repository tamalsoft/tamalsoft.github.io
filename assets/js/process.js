// Moves the stone of "How we work" (stone.js): p goes from 0, the first step, to 4, the last. site.js loads this file
// when the section comes near.
//   computer: the stone goes to the step the mouse is over, not to the mouse: inside a step the mouse moves nothing. One step
//             is one calm glide with a highest speed, and the work on it goes with the glide. Before the mouse comes, it goes
//             through slowly once by itself. (The owner, 2026-12-28: after the mouse itself every tremble was seen.)
//   phone, tablet: the picture stays under the header while the steps scroll by beneath it, and scrolling moves it.
//             When the hand stops, it goes over the nearest step.
// At rest the step is always finished. Nothing runs while nothing moves.
// Everything that moves is a `glide`, so nothing starts, stops or turns back with a jerk (node tools/glide.mjs measures it).
const { ledAt, momentAt, poseAt, stone, travel } = await import(`./stone.js${new URL(import.meta.url).search}`)

const BEFORE = -0.35 // it begins a moment before the first step: the flake is struck off when the stone is first seen
const ALONE = 0.5 // steps a second it goes by itself
const FAST = 53 // how soon the stone follows scrolling (the rate of a `glide`)
const SPEED = 5 // steps a second: the highest speed of a stone that the mouse leads…
const SOFT = 15 // …and how softly it starts, stops and turns back: one step takes 0.66 s, all four 1.27 s
const PAST = 0.15 // of a step's width: so far past its border the mouse has to be, so nothing flickers there
const BEAT = 1 / 120 // s: it is worked out in parts this long, so a slow computer shows the same way with fewer pictures
const REST = 160 // ms without a movement: the hand that scrolls has stopped
const TREMBLE = 3 // px: a hand that moves no more than this is still
const clamp = (x, max = 1, min = 0) => Math.min(max, Math.max(min, x))

/** A number that goes to `to` like a weight on a soft spring that does not swing. Wherever `to` jumps, neither its speed nor
    the push on it does, and the way is the same at any frame rate: it is (a + b·t + c·t²)·e^(-rate·t) from `to`, t seconds on.
    The higher the `rate`, the sooner it is there: after about 8 / rate seconds. */
const glide = (at, rate) => ({
  at, to: at, speed: 0, push: 0, rate,
  go(t) {
    const { rate } = this, a = this.at - this.to, b = this.speed + rate * a, c = (this.push + 2 * rate * this.speed + rate * rate * a) / 2
    const left = Math.exp(-rate * t), way = a + b * t + c * t * t, turn = b + 2 * c * t
    this.at = this.to + way * left
    this.speed = (turn - rate * way) * left
    this.push = (2 * c - 2 * rate * turn + rate * rate * way) * left
    if (Math.abs(this.at - this.to) < 0.0005 && Math.abs(this.speed) < 0.02) Object.assign(this, { at: this.to, speed: 0, push: 0 })
  },
  get still() { return this.at === this.to && !this.speed },
})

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

  const place = glide(0, FAST) // where the stone is, in steps
  const work = glide(BEFORE, 28) // the moment shown
  const haste = glide(0, 45) // how much of the flying about is left out, because the work is being caught up with
  const all = [place, work, haste]
  let alone = false // it goes by itself, and is this far:
  let run = BEFORE
  let led = null // by the mouse: see take()
  let held = Infinity // where the hand that scrolls is, in px, its trembling left out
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
  const show = () => {
    if (!stage.clientWidth || !picture) return
    const now = work.at, at = clamp(place.at, last), near = 1 - clamp((Math.abs(at - travel(now)) - 0.25) / 0.35)
    if (led) picture.draw(now, { place: at, pose: ledAt(at).map((v, i) => v + led.gap.at * led.pose[i]), haste: clamp(haste.at), near: led.even ? 1 : near, even: led.even })
    else picture.draw(now, { place: at, haste: clamp(haste.at), near })
    if (wide.matches) {
      const i = Math.min(last - 1, Math.floor(at))
      object.style.setProperty('--x', `${middles[i] + (middles[i + 1] - middles[i]) * (at - i)}px`)
    }
    const calm = led ? 1 - clamp(Math.abs(place.speed) - 0.5) : near // the words do not flash up under a stone that goes past
    words.style.opacity = calm * clamp((now - 0.86) / 0.1) * clamp((1.14 - now) / 0.1)
    const step = led ? led.step : Math.max(0, Math.round(alone ? now : place.to))
    steps.forEach((el, n) => el.classList.toggle('is-now', n === step))
  }
  const refresh = () => { measure(); show() }

  /** The mouse takes the stone over, where it is and as it is. `aim` goes to the step at the highest speed, and the stone softly
      after it. So it is never quicker than that, never goes past its step, and turns back only when the mouse does. What is
      done to it goes with its place; what is different at the start (`moment`, `pose`) fades with `gap`. */
  const take = () => {
    const pose = ledAt(place.at), gap = glide(1, SOFT)
    gap.to = 0
    led = {
      step: 0, aim: place.at, gap, moment: work.at - place.at, from: Math.floor(work.at), even: false,
      pose: poseAt(work.at).map((v, i) => v - pose[i]).map((turn) => turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))),
    }
    place.rate = SOFT
    haste.to = 1
  }
  const follow = (seconds) => {
    for (let left = seconds; left > 0; left -= BEAT) {
      const t = Math.min(left, BEAT)
      led.aim += clamp(led.step - led.aim, SPEED * t, -SPEED * t)
      place.to = led.aim
      for (const way of [place, led.gap, haste]) way.go(t)
    }
    const at = clamp(place.at + led.gap.at * led.moment, last, BEFORE)
    Object.assign(work, { at, to: at, speed: 0, push: 0 })
    // What it was in the middle of when the mouse came is finished as it began; at a step both look the same
    led.even ||= at < 1 || Math.floor(at) !== led.from || Math.abs(at - Math.round(at)) < 0.005
  }

  const tick = (time) => {
    const passed = before ? time - before : 1000 / 60, seconds = clamp(passed / 1000, 0.1, 0.001)
    before = time
    // Too much for this device: fewer dots, a few at a time, so nobody sees it change
    slow = passed > 30 && passed < 250 ? slow + 1 : Math.max(0, slow - 0.5)
    if (slow > 4 && sharp > 0.75) { sharp = Math.max(0.75, sharp * 0.9); slow = 0; measure() }
    if (led) follow(seconds)
    else goOn(seconds)
    show()
    frame = !alone && all.every((way) => way.still) && (!led || (led.gap.still && place.at === led.step)) ? 0 : requestAnimationFrame(tick)
  }
  /** By itself, or led by scrolling. */
  const goOn = (seconds) => {
    if (alone) { run = clamp(run + ALONE * seconds, last, BEFORE); work.to = settled(run) }
    const fast = clamp((Math.abs(work.speed) - 2.5) / 4), done = Math.abs(work.at - Math.round(work.at)) < 0.015
    haste.to = done ? fast : Math.max(haste.to, fast) // what lies on the ground stays there until a step is done
    const was = place.at
    for (const way of all) way.go(seconds)
    if (alone) { // the work moves the stone, and a hand that comes takes it over at the speed it has
      const at = travel(work.at)
      Object.assign(place, { at, to: at, speed: (at - was) / seconds, push: 0 })
      if (run === last) { alone = false; place.to = last }
    }
  }
  const wake = () => {
    if (frame || !seen || !picture) return
    before = 0
    frame = requestAnimationFrame(tick)
  }
  /** The mouse is at `px`: the stone goes to the step there, and to another one only when the mouse is clearly over that. */
  const point = (px) => {
    const at = between(px, middles), now = led?.step
    const step = !led ? Math.round(at) : at > now ? Math.max(now, Math.floor(at + 0.5 - PAST)) : Math.min(now, Math.ceil(at - 0.5 + PAST))
    if (step === now) return
    if (!led) take()
    alone = false
    led.step = step
    wake()
  }
  /** Scrolling is at `to`: the stone goes there while it moves, and over the nearest step when it stops. */
  const lead = (to, moving) => {
    alone = false
    led = null
    place.rate = FAST
    place.to = moving ? to : Math.round(to)
    work.to = momentAt(place.to)
    wake()
  }
  /** The hand that scrolls is at `px`. */
  const hand = (px) => {
    if (Math.abs(px - held) <= TREMBLE) return
    held = clamp(held, px + TREMBLE, px - TREMBLE)
    const to = between(held, steps.map((step) => step.offsetTop - steps[0].offsetTop))
    lead(to, true)
    clearTimeout(rest)
    rest = setTimeout(lead, REST, to, false)
  }

  section.addEventListener('pointermove', (e) => { if (wide.matches && e.pointerType !== 'touch') point(e.clientX - list.getBoundingClientRect().left) })
  const scrolled = () => {
    if (wide.matches) return
    const under = stage.offsetHeight + parseFloat(getComputedStyle(stage).top) - list.getBoundingClientRect().top // how far the steps have gone under the picture
    if (seen || under > 0) hand(Math.max(0, under))
  }
  addEventListener('scroll', scrolled, { passive: true })
  new ResizeObserver(() => { refresh(); held = Infinity; if (seen) scrolled() }).observe(list)
  new MutationObserver(show).observe(document.documentElement, { attributeFilter: ['data-theme'] })
  new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (!seen) { cancelAnimationFrame(frame); frame = 0; return }
    if (entry.intersectionRatio >= 0.6 && work.to === BEFORE && !led) { if (wide.matches) alone = true; else lead(0, false) }
    wake()
  }, { threshold: [0, 0.6] }).observe(stage)

  // A phone may take the drawing away from a page in the background, and give it back later
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); picture = null; cancelAnimationFrame(frame); frame = 0 })
  canvas.addEventListener('webglcontextrestored', async () => { if (await begin()) { refresh(); wake() } })

  refresh()
  section.classList.add('is-ready')
}
