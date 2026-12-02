// DRILL E4-1 — DO NOT MERGE. This test fails on purpose to show that a red CI blocks the merge into dev and that
// nothing is deployed to staging. The pull request is closed without merging and this branch is deleted afterwards.
import { describe, expect, it } from 'vitest'

describe('drill: a failing test stops the pipeline', () => {
  it('fails on purpose', () => {
    expect(1 + 1).toBe(3)
  })
})
