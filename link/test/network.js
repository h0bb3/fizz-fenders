export async function blockAnalytics(page) {
  await page.route(/^https?:\/\/(?:gc\.zgo\.at|(?:[\w-]+\.)*goatcounter\.com)(?::\d+)?\//i, route => route.abort())
}
// The suites written for the first pad layout keep testing it, and the
// transport through it. The tilt pad has its own suite, link/test/grip.js.
export async function firstLayout(page) {
  await page.addInitScript(() => { try { localStorage.setItem('layout','classic') } catch {} })
}
