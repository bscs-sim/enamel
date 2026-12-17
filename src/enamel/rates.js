// rates.js — live forward / reverse reaction rates of the crystal, as moving averages.
//   forward: ions joining the crystal (S.attached)   reverse: sites leaving it (S.dissolved, incl. acid)
//
//   const meter = createRateMeter()
//   meter.sample(S) after every sim step · meter.rates() → { fwd, rev, net } in ions per minute
//
// Counts go into one-second bins (sim time, so pausing doesn't dilute them); rates() averages the last
// knobs.rateWindow complete bins. The bins start pre-filled with RATE_SEED, so the readout opens at a
// typical value and blends into the measured one over the first window instead of starting at 0 / noise.
import { STEPS_PER_SEC } from './config.js'
import { knobs } from './knobs.js'

// Steady-state rates at the default sliders (H⁺ 10, Other 6×), ions/min: measured headless over
// 60–120 s from a fresh start, 6 seeds (forward 244, reverse 241). A fresh crystal runs slower for its
// first ~10 s (≈ 150 / 140), as surface sites open up.
export const RATE_SEED = { fwd: 240, rev: 240 }
const MAX_BINS = 60   // seconds kept (the longest window)
const sum = o => { let n = 0; for (const k in o) n += o[k]; return n }

export function createRateMeter(seed = RATE_SEED) {
  const fwd = new Float64Array(MAX_BINS).fill(seed.fwd / 60), rev = new Float64Array(MAX_BINS).fill(seed.rev / 60)
  let i = 0, bin = -1, lastF = 0, lastR = 0
  return {
    sample(S) {
      const f = sum(S.attached), r = sum(S.dissolved), b = Math.floor(S.step / STEPS_PER_SEC)
      if (b !== bin) { bin = b; i = (i + 1) % MAX_BINS; fwd[i] = rev[i] = 0 }   // open a new second
      fwd[i] += f - lastF; rev[i] += r - lastR; lastF = f; lastR = r
    },
    rates(secs = knobs.rateWindow) {   // average of the last `secs` complete seconds (the open one is skipped)
      const n = Math.max(1, Math.min(MAX_BINS - 1, Math.round(secs)))
      let F = 0, R = 0
      for (let k = 1; k <= n; k++) { const j = (i - k + MAX_BINS) % MAX_BINS; F += fwd[j]; R += rev[j] }
      return { fwd: F / n * 60, rev: R / n * 60, net: (F - R) / n * 60 }
    },
  }
}
