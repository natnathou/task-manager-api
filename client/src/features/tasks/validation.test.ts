import { describe, expect, it } from 'vitest'
import { MAX_TITLE_LENGTH, validateTitle } from './validation'

describe('validateTitle', () => {
  it('accepts a normal title', () => {
    expect(validateTitle('Write tests')).toBeNull()
  })

  it('accepts a title of exactly the maximum length', () => {
    expect(validateTitle('a'.repeat(MAX_TITLE_LENGTH))).toBeNull()
  })

  it.each([
    ['empty', ''],
    ['only spaces', '    '],
  ])('rejects a title that is %s', (_label, title) => {
    expect(validateTitle(title)).toBe('Title is required.')
  })

  it('rejects a title longer than the maximum', () => {
    expect(validateTitle('a'.repeat(MAX_TITLE_LENGTH + 1))).toBe(
      `Title must be at most ${MAX_TITLE_LENGTH} characters.`,
    )
  })

  it('measures the length after trimming', () => {
    const padded = `  ${'a'.repeat(MAX_TITLE_LENGTH)}  `

    expect(validateTitle(padded)).toBeNull()
  })
})
