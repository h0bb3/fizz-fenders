export async function blockAnalytics(page) {
  await page.route(/^https?:\/\/(?:gc\.zgo\.at|(?:[\w-]+\.)*goatcounter\.com)(?::\d+)?\//i, route => route.abort())
}
