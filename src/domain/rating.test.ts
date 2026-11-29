import { describe, expect, it } from 'vitest'
import { formatRating, isValidRating, RATING_VALUES, ratingLabel, starFill } from './rating'

describe('isValidRating', () => {
  it.each([0.5, 1, 2.5, 4.5, 5])('accepte %s', (rating) => {
    expect(isValidRating(rating)).toBe(true)
  })

  it.each([0, 0.25, 3.3, 5.5, 6, -1, Number.NaN])('refuse %s', (rating) => {
    expect(isValidRating(rating)).toBe(false)
  })
})

describe('RATING_VALUES', () => {
  it('liste les 10 notes possibles', () => {
    expect(RATING_VALUES).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5])
  })
})

describe('libellés', () => {
  it('formate à la française', () => {
    expect(formatRating(4.5)).toBe('4,5')
    expect(formatRating(4)).toBe('4')
  })

  it.each([
    [0.5, '0,5 étoile'],
    [1, '1 étoile'],
    [1.5, '1,5 étoile'],
    [2, '2 étoiles'],
    [4.5, '4,5 étoiles'],
  ])('%s → %s', (rating, label) => {
    expect(ratingLabel(rating)).toBe(label)
  })
})

describe('starFill', () => {
  it('remplit les étoiles pleines, à moitié ou vides', () => {
    expect([1, 2, 3, 4, 5].map((star) => starFill(star, 3.5))).toEqual([
      'full',
      'full',
      'full',
      'half',
      'empty',
    ])
    expect(starFill(1, 0.5)).toBe('half')
    expect(starFill(1, null)).toBe('empty')
  })
})
