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

export interface GalleryImage {
  src: string
  alt: string
  fit?: 'cover' | 'whole'
  focusX?: number
  focusY?: number
}

const NAV_BUTTONS = '<button class="nav prev" type="button" aria-label="Previous photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>'
  + '<button class="nav next" type="button" aria-label="Next photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>'

/** Styles for the arrows on a photo strip. They show only once the script below has run, on devices with a mouse. */
export const GALLERY_NAV_CSS = `.strip{position:relative;z-index:1}
.nav{display:none;position:absolute;top:50%;z-index:2;width:36px;height:36px;margin-top:-18px;padding:0;border:0;border-radius:50%;place-items:center;background:rgba(0,0,0,.6);color:#fff;cursor:pointer;transition:opacity .15s ease,background .15s ease}
.nav.prev{left:8px}
.nav.next{right:8px}
.nav svg{width:18px;height:18px}
.nav:hover{background:rgba(0,0,0,.85)}
.nav:focus-visible{background:rgba(0,0,0,.85);outline:2px solid #fff;outline-offset:2px}
.nav:disabled{opacity:0;pointer-events:none}
@media (hover:hover) and (pointer:fine){html.js .nav{display:grid}}`

/**
 * The page's only script: makes the arrows scroll their strip by one photo and
 * hides the arrow that has nowhere to go. Without it the strips still swipe
 * and scroll; the arrows just stay hidden. Fixed text, no page data in it.
 */
export const GALLERY_SCRIPT = '<script>(function(){var d=document,still=matchMedia("(prefers-reduced-motion: reduce)").matches;d.documentElement.classList.add("js");'
  + 'function sync(s){var g=s.querySelector(".gallery"),x=g.scrollLeft,max=g.scrollWidth-g.clientWidth;s.querySelector(".prev").disabled=x<2;s.querySelector(".next").disabled=x>max-2}'
  + '[].forEach.call(d.querySelectorAll(".strip"),function(s){s.querySelector(".gallery").addEventListener("scroll",function(){sync(s)},{passive:true});addEventListener("resize",function(){sync(s)});sync(s)});'
  + 'd.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".nav");if(!b)return;var g=b.parentNode.querySelector(".gallery"),w=g.firstElementChild.getBoundingClientRect().width+8;g.scrollBy({left:b.classList.contains("prev")?-w:w,behavior:still?"auto":"smooth"})})'
  + '})()</script>'

/** The script, when the page has a strip for it to drive. */
export function galleryScriptFor(html: string): string {
  return html.includes('class="strip"') ? GALLERY_SCRIPT : ''
}

/**
 * Photos as a strip that swipes (CSS scroll-snap) and has arrows for a mouse.
 * One photo is shown plain. A photo fills a 16:9 frame around its focus point,
 * or is shown whole: scaled into the frame in a strip, at its own shape when
 * it stands alone.
 *
 * `link` is a ready, escaped attribute string (href, ping, target). When given,
 * the photos are a link of their own, kept out of the tab order because the
 * card's title already links to the same place.
 */
export function renderGallery(images: GalleryImage[], options: EventPageRenderOptions, resolve: (href: string, options: EventPageRenderOptions) => string | undefined, link?: string): string {
  const percent = (value: number | undefined) => Math.round(Math.min(Math.max(value ?? 50, 0), 100))
  const shown = images
    .map(image => ({ image, src: resolve(image.src, options) }))
    .filter((entry): entry is { image: GalleryImage, src: string } => !!entry.src)
  if (!shown.length)
    return ''
  const solo = shown.length === 1
  const shots = shown.map(({ image, src }) => {
    const whole = image.fit === 'whole'
    const x = percent(image.focusX)
    const y = percent(image.focusY)
    // Named and built so the Tailwind lint rule does not take these for utility classes and reflow them.
    const kind = ['shot', whole ? 'whole' : '', whole && solo ? 'solo' : ''].filter(Boolean).join(' ')
    const position = !whole && (x !== 50 || y !== 50) ? ` style="object-position:${x}% ${y}%"` : ''
    return `<img class="${kind}"${position} src="${escapeHtml(src)}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async">`
  }).join('')
  if (solo)
    return link ? `<a class="photo" ${link} tabindex="-1">${shots}</a>` : shots
  const strip = link ? `<a class="gallery" ${link} tabindex="-1">${shots}</a>` : `<div class="gallery">${shots}</div>`
  return `<div class="strip">${strip}${NAV_BUTTONS}</div>`
}
