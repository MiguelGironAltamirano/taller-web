import { expect, it } from 'vitest'

// Drill 1 of the automation plan: a failing test must turn the CI red and block the merge.
// This branch is never merged: close the PR without merging once the evidence is captured.
it('fails on purpose to show that the CI blocks the merge', () => {
  expect(1 + 1).toBe(3)
})
