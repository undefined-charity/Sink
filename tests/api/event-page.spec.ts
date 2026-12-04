import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { deleteStoredLinks, fetch, fetchWithAuth, postJson, putJson, setLinkStoreD1Mode } from '../utils'

// undefined-charity fork: event pages served at a link's own URL.
const createdSlugs = new Set<string>()

beforeEach(async () => {
  await setLinkStoreD1Mode()
})

afterEach(async () => {
  await deleteStoredLinks([...createdSlugs])
  createdSlugs.clear()
})

async function createLink() {
  const slug = `page-${crypto.randomUUID().slice(0, 8)}`
  createdSlugs.add(slug)
  const response = await postJson('/api/link/create', { url: 'https://example.com/fallback', slug })
  expect(response.status).toBe(201)
  return slug
}

const page = { title: 'Frostbite After Dark', when: 'Saturday', body: 'Hello\n\n[RSVP](/rsvp)' }

describe('/api/page', () => {
  it('serves the page instead of redirecting, then redirects again once removed', async () => {
    const slug = await createLink()
    expect((await putJson('/api/page', { slug, page })).status).toBe(200)

    const served = await fetch(`/${slug}`, { redirect: 'manual' })
    expect(served.status).toBe(200)
    expect(served.headers.get('content-type')).toContain('text/html')
    const html = await served.text()
    expect(html).toContain('<h1>Frostbite After Dark</h1>')
    expect(html).toContain(`/${slug}-rsvp"`)

    const listed = await (await fetchWithAuth('/api/page/list')).json() as { slugs: string[] }
    expect(listed.slugs).toContain(slug)

    expect((await fetchWithAuth(`/api/page?slug=${slug}`, { method: 'DELETE' })).status).toBe(204)
    expect((await fetchWithAuth(`/api/page?slug=${slug}`)).status).toBe(404)
  })

  it('links plain event links straight to their destination, pinging the short link', async () => {
    const slug = await createLink()
    createdSlugs.add(`${slug}-rsvp`)
    createdSlugs.add(`${slug}-donate`)
    expect((await postJson('/api/link/create', { url: 'https://partiful.com/e/abc', slug: `${slug}-rsvp` })).status).toBe(201)
    expect((await postJson('/api/link/create', { url: 'https://example.com/give', slug: `${slug}-donate`, unsafe: true })).status).toBe(201)
    expect((await putJson('/api/page', { slug, page: { ...page, body: 'Hello\n\n[RSVP](/rsvp)\n\n[Donate](/donate)' } })).status).toBe(200)

    const html = await (await fetch(`/${slug}`, { redirect: 'manual' })).text()
    expect(html).toMatch(new RegExp(`href="https://partiful\\.com/e/abc" ping="[^"]*/${slug}-rsvp"`))
    // A link with a warning page keeps going through the short link.
    expect(html).toMatch(new RegExp(`href="[^"]*/${slug}-donate"`))
    expect(html).not.toContain('https://example.com/give')
  })

  it('serves a links-layout page whose cards go straight to their own links\' destinations', async () => {
    const slug = await createLink()
    createdSlugs.add(`${slug}-furwood`)
    expect((await postJson('/api/link/create', { url: 'https://furwoodcampout.com/', slug: `${slug}-furwood` })).status).toBe(201)
    const hub = {
      layout: 'links',
      title: 'Undefined',
      tagline: 'Safe spaces.',
      heading: 'Events',
      background: 'night',
      cards: [
        { title: 'Furwood Campout', badge: '21+', href: '/furwood', icon: 'tree', accent: '#3fb06f', images: [{ src: `/_assets/images/${slug}/a.jpg`, alt: 'Group photo' }, { src: `/_assets/images/${slug}/b.jpg` }] },
        { title: 'Elsewhere', href: 'https://example.org/' },
      ],
    }
    const saved = await putJson('/api/page', { slug, page: hub })
    expect(saved.status).toBe(200)
    const { page: stored } = await saved.json() as { page: { layout: string, cards: { images: unknown[] }[] } }
    expect(stored.layout).toBe('links')
    expect(stored.cards[0]!.images).toHaveLength(2)

    const served = await fetch(`/${slug}`, { redirect: 'manual' })
    expect(served.status).toBe(200)
    const html = await served.text()
    expect(html).toContain('data-layout="links"')
    expect(html).toContain('<h1><span>Undefined</span></h1>')
    expect(html).toMatch(new RegExp(`href="https://furwoodcampout\\.com/" ping="[^"]*/${slug}-furwood"`))
    expect(html).toContain('href="https://example.org/"')
    expect(html).toContain('<div class="strip"><a class="gallery" ')
    expect(html).toContain('<span class="pill">21+</span>')
  })

  it('rejects a links page with an invalid card', async () => {
    const slug = await createLink()
    expect((await putJson('/api/page', { slug, page: { layout: 'links', title: 'Hub', cards: [{ title: '', href: '/x' }] } })).status).toBe(400)
    expect((await putJson('/api/page', { slug, page: { layout: 'links', title: 'Hub', cards: [{ title: 'A', href: '/x', icon: 'rocket' }] } })).status).toBe(400)
  })

  it('rejects pages for missing links, invalid pages and anonymous writes', async () => {
    expect((await putJson('/api/page', { slug: 'no-such-link-xyz', page })).status).toBe(404)
    const slug = await createLink()
    expect((await putJson('/api/page', { slug, page: { title: '' } })).status).toBe(400)
    expect((await putJson('/api/page', { slug, page }, false)).status).toBe(401)
  })

  it('removes the page with its link', async () => {
    const slug = await createLink()
    await putJson('/api/page', { slug, page })
    expect((await postJson('/api/link/delete', { slug })).status).toBeLessThan(300)
    expect(await env.KV.get(`event-page:${slug}`)).toBeNull()
  })
})
