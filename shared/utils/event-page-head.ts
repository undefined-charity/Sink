// undefined-charity fork: the <head> shared by both event page layouts.
import type { EventPageRenderOptions } from './event-page-links'
import { escapeHtml } from './event-page-links'

export interface EventPageHead {
  title: string
  description: string
  /** Absolute URL of the link-preview image, if any. */
  image?: string
  themeColor: string
  /** Extra tags, already escaped (font links, JSON-LD). */
  extra?: string
  css: string
}

export function eventPageLogo(options: EventPageRenderOptions): string {
  return `${options.assetOrigin}/event/undefined-logo.svg`
}

export function renderEventPageHead(head: EventPageHead, options: EventPageRenderOptions): string {
  const e = escapeHtml
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(head.title)}</title>
<meta name="description" content="${e(head.description)}">
<link rel="canonical" href="${e(options.pageUrl)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${e(head.title)}">
<meta property="og:description" content="${e(head.description)}">
<meta property="og:url" content="${e(options.pageUrl)}">
${head.image ? `<meta property="og:image" content="${e(head.image)}">\n<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="theme-color" content="${e(head.themeColor)}">
<link rel="icon" href="${e(eventPageLogo(options))}" type="image/svg+xml">
${head.extra ?? ''}
<style>
${head.css}
</style>
</head>`
}

/** Photos as a swipeable strip (CSS scroll-snap, no script). One photo is shown plain. */
export function renderGallery(images: { src: string, alt: string }[], options: EventPageRenderOptions, resolve: (href: string, options: EventPageRenderOptions) => string | undefined, tag: 'div' | 'span' = 'div'): string {
  const shots = images
    .map((image) => {
      const src = resolve(image.src, options)
      return src ? `<img class="shot" src="${escapeHtml(src)}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async">` : ''
    })
    .filter(Boolean)
  if (!shots.length)
    return ''
  return shots.length === 1 ? shots[0]! : `<${tag} class="gallery">${shots.join('')}</${tag}>`
}
