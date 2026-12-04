// Stress test of the inbox (docs/calidad/plan-de-pruebas.md §6): ramp from 0 to 200 virtual users in 10 minutes
// to find where the list stops meeting its targets, then drop to 20 to check that the system recovers.
//
// Every request is tagged with the load band it ran in. The per-band thresholds are the reading of the test: the
// first band that fails (p95 > 1 s or more than 5 % errors) is the breaking point. Only the "recovery" band must
// pass for the system to be considered healthy; failing bands under 200 users are a finding, not a broken script.
import { sleep } from 'k6'
import exec from 'k6/execution'
import { think } from './lib/config.js'
import { listRequests, requestCounts } from './lib/inbox.js'
import { browsingSessions } from './lib/session.js'
import { summaryFor } from './lib/summary.js'
import { bandAt, k6Stages, stressStages } from './lib/stages.js'

export const options = {
  setupTimeout: '2m',
  scenarios: {
    stress: {
      executor: 'ramping-vus',
      exec: 'inboxFlow',
      startVUs: 0,
      stages: k6Stages(stressStages),
      gracefulRampDown: '30s',
    },
  },
  thresholds: Object.fromEntries(
    [...new Set(stressStages.map(s => s.band))].flatMap(band => [
      [`http_req_duration{endpoint:list,band:${band}}`, band === 'recovery-20' ? ['p(95)<500'] : ['p(95)<1000']],
      [`http_req_failed{band:${band}}`, band === 'recovery-20' ? ['rate<0.01'] : ['rate<0.05']],
    ]),
  ),
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

function currentBand() {
  return bandAt(stressStages, Date.now() - exec.scenario.startTime)
}

export function setup() {
  return { sessions: browsingSessions() }
}

export function inboxFlow(data) {
  const session = data.sessions[(exec.vu.idInTest - 1) % data.sessions.length]
  listRequests(session.token, { band: currentBand() })
  requestCounts(session.token, { band: currentBand() })
  // Busier users than in the load test: less reading between clicks pushes more requests per user.
  sleep(think(0.5, 1.5))
  listRequests(session.token, { band: currentBand() })
  sleep(think(0.5, 1.5))
}

export const handleSummary = summaryFor('stress')
