import { describe, expect, it } from 'vitest'
import { buildSlug, isValidShortSubdomain, parseShortDomains, shortUrlsAsVisited, shortUrlToSlug, slugShortDomain, slugToShortUrl, splitSlug } from '../../shared/utils/short-domains'

const domains = parseShortDomains('{"puppy.events":{},"seattlegay.events":{"prefix":"sge"},"seattlenaked.men":{"prefix":"SNM"}}')
const origin = 'https://puppy.events'

describe('parseShortDomains', () => {
  it('normalizes and puts the primary first', () => {
    expect(domains).toEqual([
      { domain: 'puppy.events', prefix: '' },
      { domain: 'seattlegay.events', prefix: 'sge' },
      { domain: 'seattlenaked.men', prefix: 'snm' },
    ])
  })

  it('falls back to single-domain mode on bad config', () => {
    expect(parseShortDomains('')).toEqual([])
    expect(parseShortDomains('not json')).toEqual([])
    expect(parseShortDomains({ 'a.com': {}, 'b.com': {} })).toEqual([])
    expect(parseShortDomains({ 'a.com': {}, 'b.com': { prefix: 'b-x' } })).toEqual([])
  })
})

describe('slugToShortUrl', () => {
  it.each([
    ['frostbiteafters', 'https://frostbiteafters.puppy.events'],
    ['frostbiteafters-rsvp', 'https://frostbiteafters.puppy.events/rsvp'],
    ['a-b-c', 'https://a.puppy.events/b-c'],
    ['sge', 'https://seattlegay.events'],
    ['sge-calendar', 'https://calendar.seattlegay.events'],
    ['snm-cagecheck', 'https://cagecheck.seattlenaked.men'],
    ['SNM-Discord', 'https://discord.seattlenaked.men'],
    ['snmx', 'https://snmx.puppy.events'],
  ])('%s -> %s', (slug, url) => {
    expect(slugToShortUrl(slug, domains, origin)).toBe(url)
  })

  it('keeps upstream URLs without config', () => {
    expect(slugToShortUrl('abc', [], origin)).toBe('https://puppy.events/abc')
  })
})

describe('buildSlug', () => {
  const [puppy, sge, snm] = domains as [typeof domains[0], typeof domains[0], typeof domains[0]]

  it('joins prefix, subdomain and path like the front Worker', () => {
    expect(buildSlug(puppy, 'frostbiteafters', 'rsvp')).toBe('frostbiteafters-rsvp')
    expect(buildSlug(puppy, '', 'frostbiteafters')).toBe('frostbiteafters')
    expect(buildSlug(puppy, '', '')).toBe('')
    expect(buildSlug(sge, '', '')).toBe('sge')
    expect(buildSlug(snm, 'CageCheck', '/a/b/')).toBe('snm-cagecheck-a-b')
  })

  it('round-trips through splitSlug and slugShortDomain', () => {
    const slug = buildSlug(snm, 'cagecheck', 'rsvp-now')
    expect(slugShortDomain(slug, domains)?.domain).toBe('seattlenaked.men')
    expect(splitSlug(slug, domains)).toEqual({ domain: snm, sub: 'cagecheck', path: 'rsvp-now' })
  })

  it('rejects hyphenated subdomains', () => {
    expect(isValidShortSubdomain('')).toBe(true)
    expect(isValidShortSubdomain('frost2')).toBe(true)
    expect(isValidShortSubdomain('frost-bite')).toBe(false)
  })
})

describe('shortUrlToSlug', () => {
  it.each([
    ['https://frostbiteafters.puppy.events/', 'frostbiteafters'],
    ['https://puppy.events/frostbiteafters/rsvp', 'frostbiteafters-rsvp'],
    ['https://seattlegay.events', 'sge'],
    ['https://www.seattlenaked.men/CageCheck/', 'snm-cagecheck'],
    ['https://cagecheck.seattlenaked.men/rsvp', 'snm-cagecheck-rsvp'],
  ])('%s -> %s', (url, slug) => {
    expect(shortUrlToSlug(url, domains)).toBe(slug)
  })

  it('ignores other hosts and junk', () => {
    expect(shortUrlToSlug('https://example.com/snm', domains)).toBeUndefined()
    expect(shortUrlToSlug('not a url', domains)).toBeUndefined()
  })
})

describe('shortUrlsAsVisited', () => {
  it('uses the visited address for the page and its sub-links', () => {
    const shortUrl = shortUrlsAsVisited('https://seattlenaked.men/cagecheck/', 'snm-cagecheck', domains, origin)
    expect(shortUrl('snm-cagecheck')).toBe('https://seattlenaked.men/cagecheck')
    expect(shortUrl('snm-cagecheck-rsvp')).toBe('https://seattlenaked.men/cagecheck/rsvp')
    expect(shortUrl('snm-discord')).toBe('https://discord.seattlenaked.men')
  })

  it('keeps the default addresses when the visited one is missing or not this slug', () => {
    for (const visited of [undefined, 'https://evil.example/cagecheck', 'https://seattlenaked.men/other', 'https://cagecheck.seattlenaked.men/typo']) {
      const shortUrl = shortUrlsAsVisited(visited, 'snm-cagecheck', domains, origin)
      expect(shortUrl('snm-cagecheck')).toBe('https://cagecheck.seattlenaked.men')
      expect(shortUrl('snm-cagecheck-rsvp')).toBe('https://cagecheck.seattlenaked.men/rsvp')
    }
  })
})
