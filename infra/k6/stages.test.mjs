import assert from 'node:assert/strict'
import test from 'node:test'
import { bandAt, k6Stages, spikeStages, stressStages } from './lib/stages.js'

test('spike recovery starts only after the ramp down has reached ten users', () => {
  assert.equal(bandAt(spikeStages, 129_999), 'spike-150')
  assert.equal(bandAt(spikeStages, 130_000), 'drop-150-10')
  assert.equal(bandAt(spikeStages, 139_999), 'drop-150-10')
  assert.equal(bandAt(spikeStages, 140_000), 'after-10')
  assert.equal(bandAt(spikeStages, 240_000), 'after-10')
})

test('stress keeps the full ramp down separate from recovered measurements', () => {
  assert.equal(bandAt(stressStages, 599_999), 'hold-200')
  assert.equal(bandAt(stressStages, 600_000), 'drop-200-20')
  assert.equal(bandAt(stressStages, 659_999), 'drop-200-20')
  assert.equal(bandAt(stressStages, 660_000), 'recovery-20')
})

test('stage conversion preserves the planned durations and peak user counts', () => {
  assert.equal(spikeStages.reduce((sum, s) => sum + s.durationMs, 0), 230_000)
  assert.equal(stressStages.reduce((sum, s) => sum + s.durationMs, 0), 780_000)
  assert.equal(Math.max(...k6Stages(spikeStages).map(s => s.target)), 150)
  assert.equal(Math.max(...k6Stages(stressStages).map(s => s.target)), 200)
})
