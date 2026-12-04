import { describe, expect, it } from 'vitest'
import { defaultEventPage, EventPageSchema } from '../../shared/schemas/event-page'
import { GALLERY_SCRIPT } from '../../shared/utils/event-page-head'
import { renderEventMarkdown, renderEventPageHtml, resolveEventHref } from '../../shared/utils/event-page-render'
import { parseShortDomains, slugToShortUrl } from '../../shared/utils/short-domains'

const domains = parseShortDomains({ 'puppy.events': {}, 'seattlenaked.men': { prefix: 'snm' } })
const origin = 'https://puppy.events'
function options(slug = 'frost') {
  return {
    slug,
    pageUrl: slugToShortUrl(slug, domains, origin),
    assetOrigin: origin,
    shortUrl: (s: string) => slugToShortUrl(s, domains, origin),
  }
}

describe('resolveEventHref', () => {
  it('maps event-relative paths onto the event\'s own links', () => {
    expect(resolveEventHref('/rsvp', options())).toBe('https://frost.puppy.events/rsvp')
    expect(resolveEventHref('/donate', options('snm-cagecheck'))).toBe('https://cagecheck.seattlenaked.men/donate')
    expect(resolveEventHref('/', options())).toBe('https://frost.puppy.events')
  })

  it('serves uploads from the Sink host and drops unsafe schemes', () => {
    expect(resolveEventHref('/_assets/images/frost/a.png', options())).toBe('https://puppy.events/_assets/images/frost/a.png')
    expect(resolveEventHref('https://partiful.com/e/x', options())).toBe('https://partiful.com/e/x')
    expect(resolveEventHref('mailto:a@b.c', options())).toBe('mailto:a@b.c')
    expect(resolveEventHref('javascript:alert(1)', options())).toBeUndefined()
    expect(resolveEventHref('//evil.example', options())).toBeUndefined()
  })
})

describe('renderEventMarkdown', () => {
  it('turns a lone link into a button and quotes into a callout', () => {
    const html = renderEventMarkdown('Grab your spot:\n\n[RSVP](/rsvp)\n\n> ### Support\n> Help out.\n>\n> [Donate](/donate)', options())
    expect(html).toContain('<p class="cta"><a class="button" href="https://frost.puppy.events/rsvp">RSVP</a></p>')
    expect(html).toContain('<aside class="callout">')
    expect(html).toContain('href="https://frost.puppy.events/donate"')
  })

  it('keeps inline links inline and renders captioned images', () => {
    const html = renderEventMarkdown('Park at [the lot](https://maps.example/x) behind.\n\n![Parking map](/_assets/images/frost/p.png "Use the back lot")', options())
    expect(html).toContain('<p>Park at <a href="https://maps.example/x"')
    expect(html).toContain('<figure><img src="https://puppy.events/_assets/images/frost/p.png" alt="Parking map" loading="lazy"><figcaption>Use the back lot</figcaption></figure>')
  })

  it('shows raw HTML as text and strips unsafe links', () => {
    const html = renderEventMarkdown('<script>alert(1)</script>\n\n[click](javascript:alert(1)) <img src=x onerror=alert(1)>', options())
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img src=x')
    expect(html).not.toContain('javascript:')
  })
})

describe('renderEventPageHtml', () => {
  it('renders a full page with escaped fields, footer and OG tags', () => {
    const page = EventPageSchema.parse({ ...defaultEventPage('Frost "After" <Dark>'), when: 'Sat', where: 'Kink Center', hero: '/_assets/images/frost/h.png' })
    const html = renderEventPageHtml(page, options())
    expect(html).toContain('<title>Frost &quot;After&quot; &lt;Dark&gt;</title>')
    expect(html).toContain('<meta property="og:image" content="https://puppy.events/_assets/images/frost/h.png">')
    expect(html).toContain('https://undefined.charity/terms/')
    expect(html).toContain('https://undefined.charity/privacy/')
    expect(html).toContain('/event/undefined-logo.svg')
    expect(html).toContain('href="https://frost.puppy.events/rsvp"')
  })

  it('rejects bad accents and requires a title', () => {
    expect(EventPageSchema.safeParse({ title: '' }).success).toBe(false)
    expect(EventPageSchema.safeParse({ title: 'x', accent: 'red' }).success).toBe(false)
  })
})

describe('rich editor HTML', () => {
  const render = (body: string) => renderEventPageHtml(EventPageSchema.parse({ title: 'T', format: 'html', body }), options())

  it('keeps formatting, buttons, callouts and images, resolving event links', () => {
    const html = render('<h2 style="text-align: center">Hi</h2><p><span style="color: #ff0000; font-family: &quot;Playfair Display&quot;, serif; font-size: 24px">Big</span> <u>u</u> <s>s</s></p><p><a class="button" href="/rsvp">RSVP</a></p><aside class="callout"><p>Box</p></aside><img src="/_assets/images/frost/a.png" alt="Map">')
    expect(html).toContain('<h2 style="text-align:center;">Hi</h2>')
    expect(html).toMatch(/<span style="color:#ff0000; font-family:"?(&quot;)?Playfair Display/)
    expect(html).toContain('<a class="button" href="https://frost.puppy.events/rsvp">RSVP</a>')
    expect(html).toContain('<aside class="callout"><p>Box</p></aside>')
    expect(html).toContain('<img src="https://puppy.events/_assets/images/frost/a.png" alt="Map">')
    expect(html).toContain('family=Playfair+Display')
  })

  it('strips scripts, handlers, unsafe URLs, foreign classes and CSS tricks', () => {
    const html = render('<script>alert(1)</script><p onclick="x()" class="evil">ok</p><a href="javascript:alert(1)">bad</a><img src="x" onerror="alert(1)"><span style="background-image: url(https://evil); color: red">s</span><iframe src="https://evil"></iframe><style>body{}</style>')
    const body = html.slice(html.indexOf('<div class="body">'))
    expect(body).not.toMatch(/<script|onclick|onerror|javascript:|url\(|<iframe|<style|class="evil"/)
    expect(body).toContain('<p>ok</p>')
  })

  it('loads no extra Google fonts when none are used', () => {
    expect(render('<p>plain</p>')).not.toContain('Playfair')
  })
})

describe('direct targets', () => {
  const direct = { ...options(), directTargets: { 'frost-rsvp': 'https://partiful.com/e/abc' } }

  it('points a plain event link straight at its destination and pings the short link', () => {
    const html = renderEventMarkdown('[RSVP](/rsvp)\n\n[Donate](/donate)', direct)
    expect(html).toContain('<a class="button" href="https://partiful.com/e/abc" ping="https://frost.puppy.events/rsvp">RSVP</a>')
    expect(html).toContain('<a class="button" href="https://frost.puppy.events/donate">Donate</a>')
  })

  it('does the same for rich-editor HTML', () => {
    const page = { ...defaultEventPage('Frost'), body: '<p><a class="button" href="/rsvp">RSVP</a> <a href="/rsvp">here</a></p>' }
    const html = renderEventPageHtml(page, direct)
    expect(html).toContain('<a class="button" href="https://partiful.com/e/abc" ping="https://frost.puppy.events/rsvp">RSVP</a>')
    expect(html).toContain('<a href="https://partiful.com/e/abc" ping="https://frost.puppy.events/rsvp">here</a>')
  })

  it('leaves the editor\'s relative links alone', () => {
    const page = { ...defaultEventPage('Frost'), body: '<p><a class="button" href="/rsvp">RSVP</a></p>' }
    expect(renderEventPageHtml(page, { ...direct, keepRelative: true })).toContain('<a class="button" href="/rsvp">RSVP</a>')
  })
})

describe('pages stored before the links layout', () => {
  it('still parse, as the event layout with no gallery or cards', () => {
    const stored = { title: 'Old page', when: 'Sat', where: '', whereUrl: '', host: '', format: 'html', body: '<p>Hi</p>', hero: '', accent: '#ea580c', background: 'dark' }
    const page = EventPageSchema.parse(stored)
    expect(page.layout).toBe('event')
    expect(page.images).toEqual([])
    expect(page.cards).toEqual([])
    const html = renderEventPageHtml(page, options())
    expect(html).toContain('<h1>Old page</h1>')
    expect(html).not.toContain('class="gallery"')
    expect(html).not.toContain('data-layout="links"')
  })
})

describe('event photo gallery', () => {
  it('shows several photos as a swipeable strip and uses the first as the preview image', () => {
    const page = EventPageSchema.parse({
      ...defaultEventPage('Frost'),
      images: [{ src: '/_assets/images/frost/a.jpg', alt: 'The "dance" floor' }, { src: '/_assets/images/frost/b.jpg' }],
    })
    const html = renderEventPageHtml(page, options())
    expect(html).toContain('<div class="photos"><div class="strip"><div class="gallery">')
    expect(html).toContain(`${GALLERY_SCRIPT}</body>`)
    expect(html).toContain('src="https://puppy.events/_assets/images/frost/a.jpg" alt="The &quot;dance&quot; floor"')
    expect(html).toContain('<meta property="og:image" content="https://puppy.events/_assets/images/frost/a.jpg">')
    expect(html).not.toContain('class="hero"')
  })

  it('shows one photo plain, and drops photos with unsafe addresses', () => {
    const page = EventPageSchema.parse({
      ...defaultEventPage('Frost'),
      images: [{ src: 'javascript:alert(1)' }, { src: '/_assets/images/frost/a.jpg' }],
    })
    const html = renderEventPageHtml(page, options())
    expect(html).toContain('<div class="photos"><img class="shot"')
    expect(html).not.toContain('javascript:')
  })
})

describe('photo fit and focus', () => {
  const page = (images: unknown[]) => EventPageSchema.parse({ title: 'Frost', images })

  it('keeps the default markup for photos stored before fit and focus existed', () => {
    const html = renderEventPageHtml(page([{ src: '/_assets/images/frost/a.jpg' }]), options())
    expect(html).toContain('<div class="photos"><img class="shot" src="https://puppy.events/_assets/images/frost/a.jpg"')
  })

  it('moves a cropped photo to its focus point', () => {
    const html = renderEventPageHtml(page([{ src: '/_assets/images/frost/a.jpg', focusX: 20.4, focusY: 100 }]), options())
    expect(html).toContain('<img class="shot" style="object-position:20% 100%" src=')
  })

  it('shows a whole photo at its own shape alone, and inside the frame in a strip', () => {
    const whole = { src: '/_assets/images/frost/a.jpg', fit: 'whole', focusX: 10 }
    expect(renderEventPageHtml(page([whole]), options())).toContain('<img class="shot whole solo" src=')
    const strip = renderEventPageHtml(page([whole, { src: '/_assets/images/frost/b.jpg' }]), options())
    expect(strip).toContain('<div class="gallery"><img class="shot whole" src=')
    expect(strip).not.toContain('solo"')
  })

  it('rejects a focus outside the photo', () => {
    expect(EventPageSchema.safeParse({ title: 'Frost', images: [{ src: '/a.jpg', focusX: 140 }] }).success).toBe(false)
  })
})

describe('links layout', () => {
  const hub = EventPageSchema.parse({
    layout: 'links',
    title: 'Undefined',
    tagline: 'Safe & affirming spaces.',
    heading: 'Events',
    background: 'night',
    footnote: 'BAD DOG® is a registered trademark of Undefined Charity.',
    cards: [
      { title: 'Furwood Campout', badge: '21+', text: 'A furry <weekend>', href: '/furwood', label: 'furwoodcampout.com', accent: '#3fb06f', icon: 'tree', images: [{ src: '/_assets/images/hub/f1.jpg', alt: 'Group photo' }, { src: '/_assets/images/hub/f2.jpg' }] },
      { title: 'BAD DOG®', href: 'https://baddogparty.com/', icon: 'spark', images: [{ src: '/_assets/images/hub/b1.jpg' }] },
      { title: 'Broken', href: 'javascript:alert(1)' },
    ],
  })

  it('renders the hub with its cards, badge, icons and galleries', () => {
    const html = renderEventPageHtml(hub, options('hub'))
    expect(html).toContain('data-bg="night" data-layout="links"')
    expect(html).toContain('<title>Undefined — Events</title>')
    expect(html).toContain('<h1><span>Undefined</span></h1>')
    expect(html).toContain('<p class="tagline">Safe &amp; affirming spaces.</p>')
    expect(html).toContain('<h2 id="cards">Events</h2>')
    expect(html).toContain('<span class="pill">21+</span>')
    expect(html).toContain('<span class="s">A furry &lt;weekend&gt;</span>')
    expect(html).toContain('<span class="u">furwoodcampout.com</span>')
    expect(html).toContain('style="--c:#3fb06f"')
    // Several photos: a strip that is its own link (out of the tab order), with arrows beside it, not inside it.
    expect(html).toContain('<div class="strip"><a class="gallery" href="https://hub.puppy.events/furwood" target="_blank" rel="noopener" tabindex="-1"><img class="shot" src="https://puppy.events/_assets/images/hub/f1.jpg" alt="Group photo"')
    expect(html).toContain('</a><button class="nav prev" type="button" aria-label="Previous photo">')
    expect(html).toContain('<button class="nav next" type="button" aria-label="Next photo">')
    // One photo: a plain linked photo, no strip and no arrows.
    expect(html).toContain('<a class="photo" href="https://baddogparty.com/" target="_blank" rel="noopener" tabindex="-1"><img class="shot" src="https://puppy.events/_assets/images/hub/b1.jpg"')
    // The title row is the card's main link; no link holds a button.
    expect(html).toContain('<li class="card on" style="--c:#3fb06f"><a class="link" href="https://hub.puppy.events/furwood" target="_blank" rel="noopener"><span class="row">')
    expect(html).not.toMatch(/<a [^>]*>(?:(?!<\/a>).)*<button/s)
    expect(html).toContain('BAD DOG<sup class="r">®</sup>')
    expect(html).toContain('/event/undefined-logo.svg')
    expect(html).toContain('EIN&nbsp;33&#8209;3432965. BAD DOG<sup class="r">®</sup> is a registered trademark')
    expect(html).toContain('<meta property="og:image" content="https://puppy.events/_assets/images/hub/f1.jpg">')
    // No Google Fonts. Two scripts: the JSON-LD data and the fixed strip-arrow script.
    expect(html).not.toContain('fonts.googleapis.com')
    expect(html.match(/<script/g)).toHaveLength(2)
    expect(html).toContain('<script type="application/ld+json">')
    expect(html).toContain(`${GALLERY_SCRIPT}</body>`)
  })

  it('carries no script when no card has a strip of photos', () => {
    const page = EventPageSchema.parse({ layout: 'links', title: 'Hub', cards: [{ title: 'One', href: '/one', images: [{ src: '/_assets/images/hub/a.jpg' }] }] })
    const html = renderEventPageHtml(page, options('hub'))
    expect(html.match(/<script/g)).toHaveLength(1)
    expect(html).not.toContain('class="nav')
  })

  it('points card links at the page\'s own links, and straight at their destination when known', () => {
    const plain = renderEventPageHtml(hub, options('hub'))
    expect(plain).toContain('href="https://hub.puppy.events/furwood" target="_blank" rel="noopener"')
    expect(plain).toContain('href="https://baddogparty.com/" target="_blank" rel="noopener"')

    const direct = renderEventPageHtml(hub, { ...options('hub'), directTargets: { 'hub-furwood': 'https://furwoodcampout.com/' } })
    expect(direct).toContain('href="https://furwoodcampout.com/" ping="https://hub.puppy.events/furwood" target="_blank" rel="noopener"')
    expect(direct).toContain('"sameAs":["https://furwoodcampout.com/","https://baddogparty.com/"]')
  })

  it('shows a card with an unusable link as plain text, not a link', () => {
    const html = renderEventPageHtml(hub, options('hub'))
    expect(html).toContain('<li class="card" style="--c:#ea580c"><div class="link"')
    expect(html).not.toContain('javascript:')
  })

  it('uses the cover image for previews when one is set', () => {
    const html = renderEventPageHtml({ ...hub, hero: '/_assets/images/hub/og.jpg' }, options('hub'))
    expect(html).toContain('<meta property="og:image" content="https://puppy.events/_assets/images/hub/og.jpg">')
  })

  it('validates cards', () => {
    expect(EventPageSchema.safeParse({ layout: 'links', title: 'x', cards: [{ title: '', href: '/a' }] }).success).toBe(false)
    expect(EventPageSchema.safeParse({ layout: 'links', title: 'x', cards: [{ title: 'A', href: '/a', accent: 'red' }] }).success).toBe(false)
    expect(EventPageSchema.safeParse({ layout: 'links', title: 'x', cards: [{ title: 'A', href: '/a', icon: 'rocket' }] }).success).toBe(false)
    expect(EventPageSchema.safeParse({ layout: 'links', title: 'x', cards: [{ title: 'A', href: '/a' }] }).success).toBe(true)
  })
})
