import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js'

/**
 * Prints the usual summary and keeps the full one as JSON in results/ (git-ignored), named after the script and
 * the moment of the run, so every figure in the test report can be traced back to its raw data.
 * RESULTS_DIR changes the folder: run.sh mounts the scripts at /scripts, while a CI runner has no such folder.
 * The folder must exist: k6 does not create it, and if it is missing it only logs an error and still exits 0.
 *
 * k6 puts whatever setup() returned into the summary as `setup_data`, and the scenarios return access tokens and
 * the passwords of the accounts they create. The summary is kept as a file and, on CI, uploaded as an artifact of a
 * public repository, so setup_data is dropped before anything is written.
 */
export function summaryFor(name) {
  const dir = (__ENV.RESULTS_DIR || '/scripts/results').replace(/\/$/, '')
  return (data) => {
    const { setup_data: _secrets, ...safe } = data
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    return {
      stdout: textSummary(safe, { indent: ' ', enableColors: false }),
      [`${dir}/${name}-${stamp}.json`]: JSON.stringify(safe, null, 2),
    }
  }
}
