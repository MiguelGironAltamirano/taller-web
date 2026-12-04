import assert from 'node:assert/strict'
import test from 'node:test'
import { validateResults } from './validate-results.mjs'

function summary(overrides = {}) {
  return { metrics: {
    http_reqs: { values: { count: 100 } },
    'http_req_duration{endpoint:list,band:hold-200}': { thresholds: { 'p(95)<1000': { ok: false } } },
    'http_req_duration{endpoint:list,band:recovery-20}': { thresholds: { 'p(95)<500': { ok: true } } },
    'http_req_failed{band:recovery-20}': { thresholds: { 'rate<0.01': { ok: true } } },
    ...overrides,
  } }
}

test('records saturation only when recovery passed', () => {
  assert.equal(validateResults('stress', 99, summary()).failedThresholds.length, 1)
})

test('rejects recovery failure even when saturation was expected', () => {
  assert.throws(() => validateResults('stress', 99, summary({
    'http_req_failed{band:recovery-20}': { thresholds: { 'rate<0.01': { ok: false } } },
  })), /Recovery/)
})

test('does not accept missing evidence, execution errors or inconsistent exit codes', () => {
  assert.throws(() => validateResults('stress', 1, summary()), /execution failed/)
  assert.throws(() => validateResults('stress', 0, summary()), /disagrees/)
  assert.throws(() => validateResults('stress', 99, summary({
    'http_req_failed{band:recovery-20}': {},
  })), /Recovery/)
  assert.throws(() => validateResults('stress', 99, summary({ http_reqs: {} })), /No HTTP/)
})

test('a load test cannot pass with any failed objective', () => {
  assert.throws(() => validateResults('load', 99, summary()), /Load objectives failed/)
  const passing = { metrics: {
    http_reqs: { values: { count: 100 } },
    http_req_failed: { thresholds: { 'rate<0.01': { ok: true } } },
  } }
  assert.equal(validateResults('load', 0, passing).status, 0)
})
