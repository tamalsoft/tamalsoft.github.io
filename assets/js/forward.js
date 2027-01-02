// An old address opens its new one at once and keeps what follows ? and #. data-places: what stood at #… on the old
// page and has a page of its own now. The pages are made by build.mjs (forwards); without scripts they refresh.
(() => {
  'use strict'
  const { to, places } = document.currentScript.dataset
  const place = JSON.parse(places ?? '{}')[location.hash.slice(1)]
  const target = new URL(place ?? to, location.href)
  target.search = location.search
  if (!place) target.hash = location.hash
  location.replace(target)
})()
