// undefined-charity fork: the 'links' layout of an event page. A link hub: logo,
// title, tagline and a list of cards, each one a link with an icon, a short
// description and its own photos. Everything is structured data and escaped
// here, so there is nothing to sanitise and no script on the page.
//
// Card links follow the event page convention: "/furwood" on slug `undto-events`
// is the page's own link `undto-events-furwood`, so the destination stays
// editable in the dashboard and clicks are counted.

import type { EventPage, EventPageCard } from '../schemas/event-page'
import type { EventPageRenderOptions } from './event-page-links'
import { eventPageLogo, GALLERY_NAV_CSS, galleryScriptFor, renderEventPageHead, renderGallery } from './event-page-head'
import { escapeHtml, eventLinkAttrs, eventLinkSlug, resolveEventHref } from './event-page-links'

type IconName = EventPageCard['icon']

// 24x24 stroke icons (inner SVG markup). Fixed set: nothing here comes from a user.
const ICONS: Record<Exclude<IconName, 'none'>, string> = {
  tree: '<path d="M12 2 6 10h3l-4 6h5v5h4v-5h5l-4-6h3z"/>',
  tent: '<path d="M3 20 12 4l9 16z"/><path d="M12 20v-6M9.5 20 12 14l2.5 6"/>',
  party: '<path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18.4 5.6l-2.1 2.1M21 12h-3"/><path d="M6 21l4-10 7 7z"/>',
  spark: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18.4 5.6l-2.1 2.1M21 12h-3M12 21v-3M5.6 18.4l2.1-2.1M18.4 18.4l-2.1-2.1"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
}

export function eventPageIconSvg(icon: IconName): string {
  if (icon === 'none')
    return ''
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[icon]}</svg>`
}

/** Escaped text with a registered-trademark sign set as a small superscript. */
function text(value: string): string {
  return escapeHtml(value).replace(/®/g, '<sup class="r">®</sup>')
}

function renderCard(card: EventPageCard, page: EventPage, options: EventPageRenderOptions): string {
  const e = escapeHtml
  const attrs = eventLinkAttrs(card.href, options)
  const url = resolveEventHref(card.href, options)
  // Opening in a new tab keeps the hub open behind the event's own site.
  const external = !!url && /^https?:/i.test(url)
  const accent = card.accent || page.accent
  const icon = eventPageIconSvg(card.icon)
  const row = `<span class="row">${icon ? `<span class="ico">${icon}</span>` : ''}<span class="txt"><span class="t">${text(card.title)}${card.badge ? ` <span class="pill">${e(card.badge)}</span>` : ''}</span>${card.text ? `<span class="s">${text(card.text)}</span>` : ''}${card.label ? `<span class="u">${e(card.label)}</span>` : ''}</span><svg class="arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></span>`
  // The card is a box holding two links to the same place: the title row
  // (stretched over the whole card) and the photos, which sit above it so they
  // can be swiped and so the strip's arrows are not inside a link.
  const link = attrs ? `${attrs}${external ? ' target="_blank" rel="noopener"' : ''}` : undefined
  const photos = renderGallery(card.images, options, resolveEventHref, link)
  // A card whose link cannot be used (unsafe scheme) still shows, just not as a link.
  return link
    ? `<li class="card on" style="--c:${e(accent)}"><a class="link" ${link}>${row}</a>${photos}</li>`
    : `<li class="card" style="--c:${e(accent)}"><div class="link">${row}</div>${photos}</li>`
}

function summary(page: EventPage): string {
  const names = page.cards.map(card => card.title).join(', ')
  return [page.tagline, names].filter(Boolean).join(' ').slice(0, 300)
}

// schema.org description of Undefined; the events' sites are listed when the
// page links straight to them.
function jsonLd(page: EventPage, options: EventPageRenderOptions): string {
  const sameAs = page.cards
    .map((card) => {
      const slug = eventLinkSlug(card.href, options.slug)
      return slug ? options.directTargets?.[slug] : (/^https?:/i.test(card.href) ? card.href : undefined)
    })
    .filter((url): url is string => !!url)
  const data = {
    '@context': 'https://schema.org',
    '@type': 'NGO',
    'name': 'Undefined',
    'url': 'https://undefined.charity/',
    'description': 'Creating safe and affirming spaces for the LGBTQIA+ community.',
    'taxID': '33-3432965',
    'nonprofitStatus': 'Nonprofit501c3',
    ...(sameAs.length ? { sameAs } : {}),
  }
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
}

const THEME_COLORS: Record<EventPage['background'], string> = {
  night: '#0b0a10',
  dark: '#111114',
  light: '#ffffff',
  undefined: '#f3b3dc',
}

function css(page: EventPage): string {
  return `:root{--accent:${escapeHtml(page.accent)};--bg:#0b0a10;--card:rgba(255,255,255,.045);--line:rgba(255,255,255,.09);--text:#f6f1f7;--muted:#a8a0b2;--tint:#fff;--red:#e13a31;--orange:#ef8d31;--yellow:#f8d13a;--green:#3fb06f;--cyan:#64c3d2;--blue:#3a6fc0;--purple:#8a63cf;--magenta:#d03a92;--rainbow:linear-gradient(90deg,var(--red),var(--orange),var(--yellow),var(--green),var(--cyan),var(--blue),var(--purple),var(--magenta));--radius:16px}
html[data-bg="dark"]{--bg:#111114;--text:#e7e7ea;--muted:#a1a1aa}
html[data-bg="light"],html[data-bg="undefined"]{--bg:#fff;--card:rgba(0,0,0,.03);--line:rgba(0,0,0,.1);--text:#1d1b22;--muted:#5c5766;--tint:#000}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;overflow-x:clip}
body{margin:0;min-height:100vh;background:var(--bg);color:var(--text);font:16px/1.45 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
html[data-bg="night"] body::before{content:"";position:fixed;inset:-20vmax;background:radial-gradient(38vmax 38vmax at 10% 0%,rgba(225,58,49,.2),transparent 60%),radial-gradient(34vmax 34vmax at 95% 15%,rgba(100,195,210,.16),transparent 60%),radial-gradient(40vmax 40vmax at 80% 95%,rgba(208,58,146,.18),transparent 60%),radial-gradient(36vmax 36vmax at 5% 85%,rgba(248,209,58,.12),transparent 60%);filter:blur(10px);z-index:-1;animation:drift 24s ease-in-out infinite alternate}
html[data-bg="dark"] body::before{content:"";position:fixed;inset:0 0 auto 0;height:420px;background:linear-gradient(160deg,color-mix(in srgb,var(--accent) 45%,#111114),#111114);z-index:-1}
html[data-bg="light"] body::before{content:"";position:fixed;inset:0 0 auto 0;height:420px;background:linear-gradient(160deg,color-mix(in srgb,var(--accent) 30%,#fff),#fff);z-index:-1}
html[data-bg="undefined"] body::before{content:"";position:absolute;inset:0 0 auto 0;height:760px;background:linear-gradient(180deg,#e3a3ee 0%,#f3b3dc 38%,#fcd9e6 70%,#fff 100%);z-index:-1}
@keyframes drift{to{transform:translate3d(3vmax,-2vmax,0) rotate(6deg)}}
main{max-width:560px;margin:0 auto;padding:calc(48px + env(safe-area-inset-top)) 20px calc(40px + env(safe-area-inset-bottom))}
header{text-align:center;margin-bottom:30px}
.avatar-wrap{position:relative;width:140px;height:140px;margin:0 auto 18px;border-radius:50%;padding:4px;background:conic-gradient(from 0deg,var(--red),var(--orange),var(--yellow),var(--green),var(--cyan),var(--blue),var(--purple),var(--magenta),var(--red));box-shadow:0 12px 44px rgba(208,58,146,.28);animation:spin 18s linear infinite}
.avatar{width:100%;height:100%;border-radius:50%;background:#fafafa;display:grid;place-items:center;animation:spin 18s linear infinite reverse}
.avatar img{width:82%;height:auto;display:block}
@keyframes spin{to{transform:rotate(360deg)}}
h1{margin:0;font-size:2.6rem;line-height:1.1;font-weight:800;letter-spacing:-.01em}
h1 span{background:var(--rainbow);-webkit-background-clip:text;background-clip:text;color:transparent}
.tagline{margin:8px auto 0;color:var(--muted);max-width:34ch}
section{margin-top:26px}
h2{margin:0 0 10px 4px;font-size:.78rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);display:flex;align-items:center;gap:8px}
h2::before{content:"";width:22px;height:6px;border-radius:3px;background:var(--rainbow)}
ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.card{--c:var(--accent);position:relative;display:flex;flex-direction:column;gap:12px;padding:14px 16px 16px;min-height:82px;background:linear-gradient(120deg,color-mix(in srgb,var(--c) 16%,transparent),color-mix(in srgb,var(--tint) 3%,transparent) 70%);border:1px solid color-mix(in srgb,var(--c) 40%,transparent);border-radius:var(--radius);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);transition:transform .15s ease,background .15s ease,border-color .15s ease,box-shadow .15s ease}
.link{display:block;color:inherit;text-decoration:none;outline:none}
a.link::before{content:"";position:absolute;inset:0;border-radius:inherit}
.photo{position:relative;z-index:1;display:block}
.card.on:hover,.card.on:focus-within{border-color:var(--c);box-shadow:0 8px 30px color-mix(in srgb,var(--c) 30%,transparent);transform:translateY(-2px)}
.card.on:has(a:active){transform:translateY(0) scale(.99)}
.row{display:flex;align-items:center;gap:14px;width:100%}
.shot{display:block;width:100%;height:auto;aspect-ratio:16/9;border-radius:12px;object-fit:cover;border:1px solid color-mix(in srgb,var(--c) 30%,transparent)}
.shot.whole{object-fit:contain;background:rgba(0,0,0,.35)}
.shot.solo{aspect-ratio:auto;max-height:640px}
.gallery{display:flex;gap:8px;width:100%;color:inherit;text-decoration:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;border-radius:12px}
.gallery::-webkit-scrollbar{display:none}
${GALLERY_NAV_CSS}
.gallery .shot{flex:0 0 86%;width:86%;scroll-snap-align:start}
.gallery .shot:last-child{scroll-snap-align:end}
.ico{flex:none;width:46px;height:46px;border-radius:13px;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 22%,transparent);color:var(--c)}
.ico svg{width:24px;height:24px}
.txt{flex:1;min-width:0}
.t{display:block;font-weight:700;font-size:1.06rem}
.s{display:block;font-size:.86rem;color:var(--muted)}
.u{display:block;font-size:.76rem;color:color-mix(in srgb,var(--c) 75%,var(--text));opacity:.85;margin-top:2px}
.arrow{flex:none;color:var(--muted);opacity:.6;transition:transform .15s,opacity .15s,color .15s}
.card.on:hover .arrow,.card.on:focus-within .arrow{transform:translateX(3px);opacity:1;color:var(--c)}
.pill{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:.68rem;font-weight:800;letter-spacing:.04em;vertical-align:2px;background:var(--c);color:#fff}
footer{margin-top:44px;text-align:center;font-size:.8rem;color:var(--muted)}
footer a{color:var(--muted)}
footer p{margin:0 0 8px}
footer .legal{font-size:.72rem;line-height:1.5;opacity:.8;max-width:44ch;margin:0 auto}
.stripe{height:4px;width:120px;margin:0 auto 16px;border-radius:2px;background:var(--rainbow);opacity:.8}
.r{font-size:.55em;line-height:0;vertical-align:super;margin-left:1px;font-weight:600}
@media (prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}}`
}

export function renderLinksPageHtml(page: EventPage, options: EventPageRenderOptions): string {
  const e = escapeHtml
  const logo = eventPageLogo(options)
  const year = new Date().getUTCFullYear()
  const cover = page.hero || page.cards.find(card => card.images.length)?.images[0]?.src || ''
  const image = cover ? resolveEventHref(cover, options) : undefined
  const cards = page.cards.map(card => renderCard(card, page, options)).join('\n')
  // Tab and share title name the section too: "Undefined — Events".
  const heading = page.heading.trim()
  const head = renderEventPageHead({
    title: heading && heading !== page.title.trim() ? `${page.title} — ${heading}` : page.title,
    description: summary(page),
    image,
    themeColor: THEME_COLORS[page.background],
    extra: jsonLd(page, options),
    css: css(page),
  }, options)

  return `<!doctype html>
<html lang="en" data-bg="${e(page.background)}" data-layout="links">
${head}
<body>
<main>
<header>
<div class="avatar-wrap"><div class="avatar"><img src="${e(logo)}" alt="Undefined logo: pride-flag petals around a question mark" width="874" height="887"></div></div>
<h1><span>${text(page.title)}</span></h1>
${page.tagline ? `<p class="tagline">${text(page.tagline)}</p>` : ''}
</header>
${cards
  ? `<section${page.heading ? ' aria-labelledby="cards"' : ''}>
${page.heading ? `<h2 id="cards">${text(page.heading)}</h2>` : ''}
<ul>
${cards}
</ul>
</section>`
  : ''}
<footer>
<div class="stripe"></div>
<p><a href="https://undefined.charity/" target="_blank" rel="noopener">undefined.charity</a> · <a href="https://undefined.charity/terms/" target="_blank" rel="noopener">Terms</a> · <a href="https://undefined.charity/privacy/" target="_blank" rel="noopener">Privacy</a></p>
<p>© ${year} Undefined. All rights reserved.</p>
<p class="legal">Undefined is a Washington 501(c)(3) nonprofit, EIN&nbsp;33&#8209;3432965.${page.footnote ? ` ${text(page.footnote)}` : ''}</p>
</footer>
</main>
${galleryScriptFor(cards)}</body>
</html>`
}
