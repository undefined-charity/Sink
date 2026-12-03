import type { H3Event } from 'h3'
import type { EventPage } from '#shared/schemas/event-page'
import { EventPageSchema } from '#shared/schemas/event-page'
import { eventLinkSlug, renderEventPageHtml } from '#shared/utils/event-page-render'
import { parseShortDomains, shortUrlsAsVisited } from '#shared/utils/short-domains'

// undefined-charity fork: event pages live in KV next to their link.
const PREFIX = 'event-page:'

function kv(event: H3Event) {
  return event.context.cloudflare.env.KV
}

export async function getEventPage(event: H3Event, slug: string, cacheTtl?: number): Promise<EventPage | null> {
  const raw = await kv(event).get(`${PREFIX}${slug}`, { type: 'json', ...(cacheTtl ? { cacheTtl: Math.max(cacheTtl, 60) } : {}) })
  if (!raw)
    return null
  const parsed = EventPageSchema.safeParse(raw)
  return parsed.success ? parsed.data : null
}

export async function putEventPage(event: H3Event, slug: string, page: EventPage): Promise<void> {
  await kv(event).put(`${PREFIX}${slug}`, JSON.stringify(page))
}

export async function deleteEventPage(event: H3Event, slug: string): Promise<void> {
  await kv(event).delete(`${PREFIX}${slug}`)
}

export async function listEventPageSlugs(event: H3Event): Promise<string[]> {
  const slugs: string[] = []
  let cursor: string | undefined
  do {
    const page = await kv(event).list({ prefix: PREFIX, cursor })
    slugs.push(...page.keys.map(key => key.name.slice(PREFIX.length)))
    cursor = page.list_complete ? undefined : page.cursor
  } while (cursor)
  return slugs
}

// Current destinations of the page's own links ("/rsvp" -> link `<slug>-rsvp`)
// that are plain redirects, so the page can link straight to them. Links whose
// target depends on the visitor or needs a gate (device/geo targets, password,
// warning, cloaking, proxy, expiry) keep going through the short link.
async function directTargets(event: H3Event, slug: string, page: EventPage, cacheTtl?: number): Promise<Record<string, string>> {
  const slugs = new Set<string>()
  for (const match of page.body.matchAll(/(?:href\s*=\s*["']|\]\()\s*(\/[^"')\s]*)/g)) {
    const linkSlug = eventLinkSlug(match[1]!, slug)
    if (linkSlug)
      slugs.add(linkSlug)
  }
  // A links page keeps its targets in its cards rather than in the body.
  for (const card of page.cards) {
    const linkSlug = eventLinkSlug(card.href, slug)
    if (linkSlug)
      slugs.add(linkSlug)
  }
  const now = Math.floor(Date.now() / 1000)
  const entries = await Promise.all([...slugs].map(async (linkSlug) => {
    try {
      const link = await getLink(event, linkSlug, cacheTtl)
      const plain = link && !link.password && !link.unsafe && !link.cloaking && !link.proxy
        && !link.apple && !link.google && !Object.keys(link.geo ?? {}).length
        && !(link.expiration && link.expiration <= now)
      return plain ? [linkSlug, link.url] as const : undefined
    }
    catch {
      return undefined
    }
  }))
  return Object.fromEntries(entries.filter(entry => entry !== undefined))
}

export async function renderEventPageForRequest(event: H3Event, slug: string, page: EventPage, cacheTtl?: number): Promise<string> {
  const domains = parseShortDomains(useRuntimeConfig(event).public.shortDomains)
  // Uploads and theme files live on Sink's own host (the primary short
  // domain). Requests arriving through the rewrite Worker keep the visitor's
  // Host header, so the request origin may be a subdomain that would turn
  // /_assets/... into a slug.
  const primary = domains.find(d => !d.prefix)
  const assetOrigin = primary ? `https://${primary.domain}` : getRequestURL(event).origin
  // The front Worker passes the address the visitor used, so a page reached as
  // <domain>/<name> names itself and its sub-links that way rather than
  // <name>.<domain>. The value is only honoured when it maps back to this slug.
  const shortUrl = shortUrlsAsVisited(getHeader(event, 'x-short-url'), slug, domains, assetOrigin)
  return renderEventPageHtml(page, { slug, pageUrl: shortUrl(slug), assetOrigin, shortUrl, directTargets: await directTargets(event, slug, page, cacheTtl) })
}
