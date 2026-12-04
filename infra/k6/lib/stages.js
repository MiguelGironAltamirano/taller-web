// One definition drives both k6's schedule and measurement labels. In particular,
// requests during a ramp down are not measurements at the recovered load.
export const stressStages = [
  { durationMs: 120_000, target: 50, band: 'ramp-0-50' },
  { durationMs: 120_000, target: 100, band: 'ramp-50-100' },
  { durationMs: 120_000, target: 150, band: 'ramp-100-150' },
  { durationMs: 120_000, target: 200, band: 'ramp-150-200' },
  { durationMs: 120_000, target: 200, band: 'hold-200' },
  { durationMs: 60_000, target: 20, band: 'drop-200-20' },
  { durationMs: 120_000, target: 20, band: 'recovery-20' },
]

export const spikeStages = [
  { durationMs: 60_000, target: 10, band: 'baseline-10' },
  { durationMs: 10_000, target: 150, band: 'spike-150' },
  { durationMs: 60_000, target: 150, band: 'spike-150' },
  { durationMs: 10_000, target: 10, band: 'drop-150-10' },
  { durationMs: 90_000, target: 10, band: 'after-10' },
]

export const k6Stages = stages => stages.map(({ durationMs, target }) => ({ duration: `${durationMs}ms`, target }))

export function bandAt(stages, elapsedMs) {
  let end = 0
  for (const stage of stages) {
    end += stage.durationMs
    if (elapsedMs < end) return stage.band
  }
  // Requests in the graceful shutdown still belong to the final load band.
  return stages[stages.length - 1].band
}
