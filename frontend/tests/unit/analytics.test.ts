// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-H5X9EWVQ9J')
  delete window.dataLayer
  delete window.gtag
  document.head.querySelectorAll('script').forEach(script => script.remove())
})

afterEach(() => {
  vi.unstubAllEnvs()
  delete window.dataLayer
  delete window.gtag
  document.head.querySelectorAll('script').forEach(script => script.remove())
})

const commands = () =>
  (window.dataLayer ?? []).map(command => Array.from(command as IArguments))

describe('GA4 command queue', () => {
  it('queues Arguments objects and initializes only once', async () => {
    const { initializeAnalytics } = await import('../../src/analytics')
    initializeAnalytics()
    initializeAnalytics()

    expect(window.dataLayer).toHaveLength(2)
    for (const command of window.dataLayer ?? []) {
      expect(Array.isArray(command)).toBe(false)
      expect(Object.prototype.toString.call(command)).toBe('[object Arguments]')
    }
    expect(commands()).toEqual([
      ['js', expect.any(Date)],
      ['config', 'G-H5X9EWVQ9J', { send_page_view: false }],
    ])
    expect(document.head.querySelectorAll('script')).toHaveLength(1)
    expect(document.head.querySelector('script')?.src).toBe(
      'https://www.googletagmanager.com/gtag/js?id=G-H5X9EWVQ9J',
    )
  })

  it('queues the first page view after configuration', async () => {
    const { trackPageView } = await import('../../src/analytics')
    document.title = 'GitRamen'
    trackPageView('/how-to-play')

    expect(commands()[2]).toEqual([
      'event', 'page_view', {
        page_path: '/how-to-play',
        page_location: window.location.origin + '/how-to-play',
        page_title: 'GitRamen',
      },
    ])
    expect(Object.prototype.toString.call(window.dataLayer?.[2])).toBe('[object Arguments]')
  })

  it('queues game events with their course parameter', async () => {
    const { trackAnalyticsEvent } = await import('../../src/analytics')
    trackAnalyticsEvent('game_start', { course: 2 })
    trackAnalyticsEvent('game_over', { course: 2 })

    expect(commands().slice(2)).toEqual([
      ['event', 'game_start', { course: 2 }],
      ['event', 'game_over', { course: 2 }],
    ])
    for (const command of window.dataLayer ?? []) {
      expect(Object.prototype.toString.call(command)).toBe('[object Arguments]')
    }
    expect(document.head.querySelectorAll('script')).toHaveLength(1)
  })

  it('does not load a tag or queue events without a measurement ID', async () => {
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', '')
    const { initializeAnalytics, trackPageView, trackAnalyticsEvent } =
      await import('../../src/analytics')
    initializeAnalytics()
    trackPageView('/')
    trackAnalyticsEvent('game_start', { course: 1 })

    expect(window.dataLayer).toBeUndefined()
    expect(window.gtag).toBeUndefined()
    expect(document.head.querySelectorAll('script')).toHaveLength(0)
  })
})

