import { describe, expect, it } from 'vitest'
import { SKETCHES, sketchFor, type SketchPlace } from '../src/lib/sketches'
import { lookFor, sceneForTopic } from '../src/lib/photos'

const DAY = 86_400_000

describe('sketches', () => {
  it('keeps the same note all day and changes it the next day', () => {
    const a = sketchFor('home-top', 100 * DAY + 1000)
    expect(sketchFor('home-top', 100 * DAY + 80_000_000)).toBe(a)
    expect(sketchFor('home-top', 101 * DAY + 1000)).not.toBe(a)
  })
  it('has gentle notes in every place and promises no cure', () => {
    for (const place of Object.keys(SKETCHES) as SketchPlace[]) {
      expect(SKETCHES[place].length).toBeGreaterThanOrEqual(3)
      for (const t of SKETCHES[place]) {
        expect(t.length).toBeLessThan(40)
        expect(t).not.toMatch(/cure|fix|solve/i)
      }
    }
  })
  it('copes with a time before 1970', () => {
    expect(typeof sketchFor('empty', -5 * DAY)).toBe('string')
  })
})

describe('photos', () => {
  it('gives the same picture to the same topic, any case', () => {
    expect(sceneForTopic('Grief')).toBe(sceneForTopic(' grief '))
    expect(sceneForTopic('The latest talk')).toBe('room-warm')
  })
  it('still picks a picture for a topic it has not seen, steadily', () => {
    expect(sceneForTopic('Moving abroad')).toBe(sceneForTopic('moving abroad'))
  })
  it('always gives a complete look, whatever the id', () => {
    for (const id of ['t-amina', 't-james', 't-grace', '', 'x', 'a-very-long-id-for-someone-new-0123456789', ...Array.from({ length: 300 }, (_, i) => `id-${i}`)]) {
      const l = lookFor(id)
      expect(l.skin && l.hair && l.cloth && l.bg[0] && l.bg[1]).toBeTruthy()
    }
  })
  it('gives the same look to the same person', () => {
    expect(lookFor('t-amina')).toEqual(lookFor('t-amina'))
  })
})
