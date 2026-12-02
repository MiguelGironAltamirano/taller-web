// Staging: light, read-only load against a deployed environment (docs/calidad/plan-de-pruebas.md §6).
//
// It is not smoke.js pointed at another URL. smoke.js logs in the demo accounts, and a user has a single open session,
// so on a shared staging it would close the session of anyone using those accounts (even during a demo); it also
// creates accounts through the administrator. This scenario logs in once, with the account dedicated to automated
// checks, and only reads: the inbox with its filters, the counters, a detail, the notifications and the catalogs.
//
// Required environment:
//   BASE_URL                      Public URL of the deployment, e.g. https://staging.example.app
//   SMOKE_EMAIL, SMOKE_PASSWORD   The dedicated requester account (the same one infra/smoke.sh uses)
// Optional: STAGING_VUS (default 5), STAGING_DURATION (default 1m), RESULTS_DIR (where the JSON summary is kept).
import http from 'k6/http'
import { check, fail, group, sleep } from 'k6'
import { API, think } from './lib/config.js'
import { listRequests, requestCounts } from './lib/inbox.js'
import { authHeaders, login } from './lib/session.js'
import { summaryFor } from './lib/summary.js'

const EMAIL = __ENV.SMOKE_EMAIL
const PASSWORD = __ENV.SMOKE_PASSWORD

export const options = {
  scenarios: {
    browse: {
      executor: 'constant-vus',
      vus: Number(__ENV.STAGING_VUS || 5),
      duration: __ENV.STAGING_DURATION || '1m',
    },
  },
  // The latency thresholds are the ones of the plan; staging adds the network between the runner and the host.
  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate<0.01'],
    'http_req_duration{endpoint:list}': ['p(95)<500', 'p(99)<1000'],
    'http_req_duration{endpoint:counts}': ['p(95)<400'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

export function setup() {
  if (!__ENV.BASE_URL) fail('BASE_URL is required: the public URL of the deployment')
  if (!EMAIL || !PASSWORD) fail('SMOKE_EMAIL and SMOKE_PASSWORD are required: the dedicated test account')
  // One login for the whole run: the virtual users share the session, as several tabs of one browser would.
  const token = login(EMAIL, PASSWORD, { phase: 'setup' })
  if (!token) fail(`setup: could not log in ${EMAIL}`)
  return { token }
}

export default function ({ token }) {
  group('inbox', () => {
    const page = listRequests(token)
    requestCounts(token)
    // A fresh dedicated account has no requests yet; the detail is checked as soon as it has one.
    const first = page.status === 200 ? page.json('items.0.code') : null
    if (first) {
      const detail = http.get(`${API}/requests/${first}`, {
        ...authHeaders(token),
        tags: { endpoint: 'detail', name: 'GET /requests/{code}' },
      })
      check(detail, { 'detail 200': (r) => r.status === 200 })
    }
  })
  group('notifications', () => {
    const res = http.get(`${API}/notifications`, {
      ...authHeaders(token),
      tags: { endpoint: 'notifications', name: 'GET /notifications' },
    })
    check(res, { 'notifications is a list': (r) => r.status === 200 && Array.isArray(r.json()) })
  })
  group('catalogs', () => {
    const res = http.get(`${API}/catalogs`, {
      ...authHeaders(token),
      tags: { endpoint: 'catalogs', name: 'GET /catalogs' },
    })
    check(res, { 'catalogs have areas': (r) => r.status === 200 && Array.isArray(r.json('areas')) })
  })
  sleep(think(1, 3))
}

export const handleSummary = summaryFor('staging')
