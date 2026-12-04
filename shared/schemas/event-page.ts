import { z } from 'zod'

// undefined-charity fork: a one-page site served at a link's own URL instead of
// redirecting. Stored in KV next to the link (event-page:<slug>).
//
// Two layouts share the record:
// - 'event': one event (when / where / rich body), optionally with a photo gallery
// - 'links': a link hub (logo, tagline and a list of cards, each a link with its
//   own photos), e.g. a page listing several events
// Every field added after the first release has a default, so pages stored
// before it keep parsing.

export const EVENT_PAGE_BACKGROUNDS = ['undefined', 'light', 'dark', 'night'] as const
export const EVENT_PAGE_LAYOUTS = ['event', 'links'] as const
/** Built-in card icons (drawn by the renderer; no uploads, no markup from users). */
export const EVENT_PAGE_ICONS = ['none', 'tree', 'tent', 'party', 'spark', 'calendar', 'ticket', 'heart', 'music', 'star', 'link'] as const

export const EVENT_PAGE_MAX_IMAGES = 12
export const EVENT_PAGE_MAX_CARDS = 24
export const EVENT_PAGE_MAX_CARD_IMAGES = 8

const HEX_COLOR = /^#[0-9a-f]{6}$/i

export const EVENT_PAGE_IMAGE_FITS = ['cover', 'whole'] as const

export const EventPageImageSchema = z.object({
  src: z.string().trim().min(1).max(2048),
  alt: z.string().trim().max(300).default(''),
  // 'cover' fills the 16:9 frame and crops the rest; 'whole' shows the entire photo.
  fit: z.enum(EVENT_PAGE_IMAGE_FITS).default('cover'),
  // With 'cover': the part of the photo kept in view, as a percentage from the left and top.
  focusX: z.number().min(0).max(100).default(50),
  focusY: z.number().min(0).max(100).default(50),
})

export type EventPageImage = z.infer<typeof EventPageImageSchema>

export const EventPageCardSchema = z.object({
  title: z.string().trim().min(1, 'Every card needs a title').max(120),
  /** Small pill after the title, e.g. "21+". */
  badge: z.string().trim().max(16).default(''),
  text: z.string().trim().max(300).default(''),
  /** "/furwood" for the page's own link (`<slug>-furwood`), or a full http(s) URL. */
  href: z.string().trim().min(1, 'Every card needs a link').max(2048),
  /** Shown under the text, e.g. the destination's domain. */
  label: z.string().trim().max(120).default(''),
  /** Card colour; empty uses the page accent. */
  accent: z.union([z.literal(''), z.string().trim().regex(HEX_COLOR, 'Card color must be a #rrggbb color')]).default(''),
  icon: z.enum(EVENT_PAGE_ICONS).default('none'),
  images: z.array(EventPageImageSchema).max(EVENT_PAGE_MAX_CARD_IMAGES).default([]),
})

export type EventPageCard = z.infer<typeof EventPageCardSchema>

export const EventPageSchema = z.object({
  layout: z.enum(EVENT_PAGE_LAYOUTS).default('event'),
  title: z.string().trim().min(1, 'Title is required').max(200),
  when: z.string().trim().max(200).default(''),
  where: z.string().trim().max(200).default(''),
  whereUrl: z.union([z.literal(''), z.string().trim().url().max(2048)]).default(''),
  host: z.string().trim().max(300).default(''),
  // 'html' from the rich editor (sanitised on render); 'markdown' for pages saved before it.
  format: z.enum(['markdown', 'html']).default('markdown'),
  body: z.string().max(200_000).default(''),
  // Cover image: shown on an event page that has no gallery, and the link-preview image.
  hero: z.string().trim().max(2048).default(''),
  // Event layout: photos shown as a swipeable gallery in place of the single cover.
  images: z.array(EventPageImageSchema).max(EVENT_PAGE_MAX_IMAGES).default([]),
  accent: z.string().trim().regex(HEX_COLOR, 'Accent must be a #rrggbb color').default('#ea580c'),
  background: z.enum(EVENT_PAGE_BACKGROUNDS).default('undefined'),
  // Links layout.
  tagline: z.string().trim().max(200).default(''),
  /** Heading above the cards, e.g. "Events". */
  heading: z.string().trim().max(60).default(''),
  cards: z.array(EventPageCardSchema).max(EVENT_PAGE_MAX_CARDS).default([]),
  /** Small print at the foot of a links page, e.g. a trademark line. */
  footnote: z.string().trim().max(400).default(''),
})

export type EventPage = z.infer<typeof EventPageSchema>

export const SaveEventPageSchema = z.object({
  slug: z.string().trim().min(1).max(2048),
  page: EventPageSchema,
})

/** A blank page object with every field present (form state before a page is switched on). */
export function emptyEventPage(): EventPage {
  return {
    layout: 'event',
    title: '',
    when: '',
    where: '',
    whereUrl: '',
    host: '',
    format: 'html',
    body: '',
    hero: '',
    images: [],
    accent: '#ea580c',
    background: 'undefined',
    tagline: '',
    heading: '',
    cards: [],
    footnote: '',
  }
}

export function emptyEventPageCard(): EventPageCard {
  return { title: '', badge: '', text: '', href: '', label: '', accent: '', icon: 'none', images: [] }
}

export function defaultEventPage(title = ''): EventPage {
  return {
    ...emptyEventPage(),
    title,
    host: 'Brought to you by Undefined.',
    body: [
      '<h2>What to Expect</h2>',
      '<ul><li><p>Something for everyone.</p></li><li><p>Consent is sexy — and being impaired means you can\'t consent.</p></li></ul>',
      '<h2>Getting In</h2>',
      '<p>Add parking or entry directions here. Use the image button to add a map or photo.</p>',
      '<h2>RSVP</h2>',
      '<p>Grab your spot:</p>',
      '<p><a class="button" href="/rsvp">RSVP</a></p>',
      '<aside class="callout"><h3>Support the event</h3><p>Undefined is a nonprofit and relies on your donations to run events like these. To keep more events coming, please consider donating <strong>$10</strong>.</p><p><a class="button" href="/donate">Donate</a></p></aside>',
    ].join(''),
  }
}

/** Starting point when a page is switched to the links layout. */
export function defaultLinksPage(title = ''): Partial<EventPage> {
  return {
    title: title || 'Undefined',
    tagline: 'Creating safe & affirming spaces for the LGBTQIA+ community.',
    heading: 'Events',
    background: 'night',
  }
}
