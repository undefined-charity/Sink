---
title: Event Pages
description: Serve a one-page site from a short link, as a single event or a hub of links, with photo galleries and themes.
---

# Event Pages

This fork adds **event pages**: a link can serve a one-page site instead of redirecting. Switch on **Event page** in the link editor and choose a layout. The page is plain HTML and CSS rendered on the Worker. Its only script is a few fixed lines that drive the previous/next arrows on photo strips; everything else works without it.

## Layouts

| Layout       | For                          | Main fields                                                         |
| ------------ | ---------------------------- | ------------------------------------------------------------------- |
| **Event**    | One event                    | Title, when, where, map link, hosted-by line, rich-text body        |
| **Link hub** | A page of links to elsewhere | Title, tagline, section heading, up to 24 cards, footer small print |

Both layouts share a link-preview image, a theme (`undefined`, `light`, `dark`, `night`) and an accent color.

## Photos

- The **Event** layout takes an optional gallery of up to 12 photos. It replaces the single header image when present.
- Each **Link hub** card takes up to 8 photos.
- A photo either fills a 16:9 frame (`fit: cover`, cropped around its focus point `focusX` / `focusY`, set by clicking the photo in the editor) or is shown whole (`fit: whole`): at its own shape when it stands alone, scaled into the frame when it is part of a strip.
- The **Event** layout's rich-text body also takes images anywhere in the text; the toolbar's image button accepts several files at once.
- One photo is shown as a plain image. Two or more become a strip built with CSS scroll snap: it swipes on touch screens and shows previous/next arrows on devices with a mouse.
- Photos are uploaded through `POST /api/upload/image` (JPEG, PNG, WebP or GIF, 5 MB each) and served from `/_assets/`. Every photo has its own alt text.

## Cards

A card has a title, an optional badge, a description, a link, an optional shown address, an icon from a small built-in set, a color and its photos.

A card link is either a full `https://` address or a path relative to the page. On the page with slug `events`, the card link `/tickets` refers to the link `events-tickets`. The page links straight to that link's destination and adds a `ping` to the short link, so the visit is counted and the destination can be changed later without editing the page. Body links and buttons in the Event layout follow the same rule.

## Addresses

With several short domains configured, a page has two equivalent addresses: `<name>.<domain>` and `<domain>/<name>`. The front Worker sends the address the visitor used in the `x-short-url` request header, and the page uses it for its canonical URL and for the `ping` targets of its links. The header is ignored unless it maps back to the page's own slug.

## Storage and API

Pages are stored in KV under `event-page:<slug>` and deleted with their link. Uploaded photos stay in R2.

| Method   | Path             | Purpose                         |
| -------- | ---------------- | ------------------------------- |
| `GET`    | `/api/page`      | Read a page (`?slug=`)          |
| `PUT`    | `/api/page`      | Save a page (`{ slug, page }`)  |
| `DELETE` | `/api/page`      | Remove a page                   |
| `GET`    | `/api/page/list` | List the slugs that have a page |

The schema is `EventPageSchema` in `shared/schemas/event-page.ts`. Fields added after the first release all have defaults, so pages stored by an older version keep rendering.

## Code

- `shared/schemas/event-page.ts`: fields and limits for both layouts
- `shared/utils/event-page-render.ts`: the Event layout, and the entry point `renderEventPageHtml`
- `shared/utils/event-page-hub.ts`: the Link hub layout
- `shared/utils/event-page-head.ts`: the shared `<head>` and gallery markup
- `server/utils/event-page.ts`: storage and link resolution
- `app/components/dashboard/links/editor/EventPage.vue`, `EventPageCards.vue`, `ImageListUploader.vue`: the editor
