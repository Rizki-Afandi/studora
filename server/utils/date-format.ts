import 'server-only'

const formatterCache = new Map<string, Intl.DateTimeFormat>()

/**
 * OPT-X11: Format tanggal efisien dengan cache Intl.DateTimeFormat per locale & opsi.
 * Menghindari overhead instansiasi berulang pada jalur panas (hot path).
 */
export function getCachedDateTimeFormatter(
  locale = 'id-ID',
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }
): Intl.DateTimeFormat {
  const key = `${locale}:${JSON.stringify(options)}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options)
    formatterCache.set(key, formatter)
  }
  return formatter
}

export function formatDateWithCache(
  date: Date | string | number,
  locale = 'id-ID',
  options?: Intl.DateTimeFormatOptions
): string {
  const d = date instanceof Date ? date : new Date(date)
  return getCachedDateTimeFormatter(locale, options).format(d)
}
