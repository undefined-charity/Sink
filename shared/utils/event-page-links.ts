// undefined-charity fork: URL handling shared by the event page renderer and sanitiser.

export interface EventPageRenderOptions {
  slug: string
  /** Public URL of the page itself (canonical / og:url). */
  pageUrl: string
  /** Origin that serves /_assets uploads and /event theme files, e.g. https://puppy.events */
  assetOrigin: string
  /** Public URL for a slug (the multi-domain mapping). */
  shortUrl: (slug: string) => string
  /** Leave event-relative "/rsvp" targets as written (editor round-trips). */
  keepRelative?: boolean
  /**
   * Public page only: slug -> current destination of the event's own plain
   * links. Buttons then point straight at the destination, because iOS opens
   * an app (e.g. Partiful's universal links) only when the tapped link is the
   * app's own URL, not a same-site link that redirects there. The short link
   * stays the one place to change the target, and is the `ping` target so the
   * click is still counted.
   */
  directTargets?: Record<string, string>
}

const SAFE_URL = /^(?:https?:|mailto:|tel:)/i

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** The slug an event-relative target such as "/rsvp" stands for (`frost-rsvp`), if any. */
export function eventLinkSlug(href: string, slug: string): string | undefined {
  const value = href.trim()
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/_assets/') || value.startsWith('/event/'))
    return undefined
  const path = value.split(/[?#]/)[0]!.split('/').filter(Boolean).join('-').toLowerCase()
  return path ? `${slug}-${path}` : undefined
}

export function resolveEventHref(href: string, options: EventPageRenderOptions): string | undefined {
  const value = href.trim()
  if (value.startsWith('/_assets/') || value.startsWith('/event/'))
    return `${options.assetOrigin}${value}`
  if (options.keepRelative && value.startsWith('/') && !value.startsWith('//'))
    return value
  if (value.startsWith('/') && !value.startsWith('//')) {
    const slug = eventLinkSlug(value, options.slug)
    return slug ? options.shortUrl(slug) : options.pageUrl
  }
  if (value.startsWith('#'))
    return value
  return SAFE_URL.test(value) ? value : undefined
}

/** Attributes for a link: href, plus ping when it goes straight to an event link's destination. */
export function eventLinkAttrs(href: string, options: EventPageRenderOptions): string | undefined {
  const url = resolveEventHref(href, options)
  if (!url)
    return undefined
  const slug = options.keepRelative ? undefined : eventLinkSlug(href, options.slug)
  const direct = slug ? options.directTargets?.[slug] : undefined
  return direct
    ? `href="${escapeHtml(direct)}" ping="${escapeHtml(url)}"`
    : `href="${escapeHtml(url)}"`
}
