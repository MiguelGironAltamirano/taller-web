import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// k6 exits 99 for any failed threshold. Stress/spike deliberately explore
// saturation, but recovery must pass; execution errors must never be accepted.
export function validateResults(profile, status, summary) {
  if (!['load', 'stress', 'spike'].includes(profile)) throw new Error('Unknown profile')
  if (![0, 99].includes(status)) throw new Error(`k6 execution failed (${status})`)
  const metrics = summary.metrics
  if (!(metrics?.http_reqs?.values?.count > 0)) throw new Error('No HTTP measurements')
  const thresholds = Object.entries(metrics).flatMap(([metric, data]) =>
    Object.entries(data.thresholds ?? {}).map(([expression, result]) => ({
      metric, expression, ok: result.ok,
    })))
  if (!thresholds.length || thresholds.some(t => typeof t.ok !== 'boolean')) {
    throw new Error('Missing or invalid threshold results')
  }
  const failed = thresholds.filter(t => !t.ok)
  if ((status === 0 && failed.length) || (status === 99 && !failed.length)) {
    throw new Error('Exit status disagrees with the measured thresholds')
  }
  if (profile === 'load') {
    if (failed.length) throw new Error(`Load objectives failed: ${JSON.stringify(failed)}`)
  } else {
    const band = profile === 'stress' ? 'recovery-20' : 'after-10'
    const required = [
      `http_req_duration{endpoint:list,band:${band}}`,
      `http_req_failed{band:${band}}`,
    ]
    for (const metric of required) {
      if (!thresholds.some(t => t.metric === metric) || thresholds.some(t => t.metric === metric && !t.ok)) {
        throw new Error(`Recovery objective missing or failed: ${metric}`)
      }
    }
  }
  return { profile, status, failedThresholds: failed, recoveryVerified: profile !== 'load' }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [profile, status] = process.argv.slice(2)
  const dir = join(dirname(fileURLToPath(import.meta.url)), 'results')
  const files = readdirSync(dir).filter(name => name.startsWith(`${profile}-`) && name.endsWith('.json'))
  if (files.length !== 1) throw new Error(`Expected exactly one ${profile} summary, found ${files.length}`)
  console.log(JSON.stringify(validateResults(profile, Number(status), JSON.parse(readFileSync(join(dir, files[0]), 'utf8'))), null, 2))
}
