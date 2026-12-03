import { describe, expect, it } from 'vitest'

// Demo only: fails on purpose to show how CI blocks a pull request. Never merge.
describe('CI demo', () => {
  it('fails on purpose', () => {
    expect(1 + 1).toBe(3)
  })
})
