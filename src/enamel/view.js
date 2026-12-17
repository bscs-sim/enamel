// view.js — owns the simulation and runs the frame loop for the canvas.
//
//   const view = createEnamelView(canvas, { getTargets, isPaused, drawOptions, onFrameCost, onCounts })
//     drawOptions() → { darkMode, showField, showCharge, fieldBlur, chargeLite } (see drawEnamel.js)
//   view.reset()   — fresh crystal, solution refilled at the current targets (and a freshly seeded rate meter)
//
// Pacing is wall-clock: STEPS_PER_SEC sim steps per real second on any machine (at most
// MAX_STEPS_PER_FRAME per frame, so a slow machine lags instead of spiralling). Every frame draws;
// counts and forward / reverse rates (rates.js) are reported a few times a second.
import { STEPS_PER_SEC, MAX_STEPS_PER_FRAME, MAX_FRAME_DT } from './config.js'
import { buildLattice } from './hapLattice.js'
import { makeSolution, stepSolution, countIons, countSites } from './solution.js'
import { drawEnamel } from './drawEnamel.js'
import { createRateMeter } from './rates.js'

export function createEnamelView(canvas, { getTargets, isPaused, drawOptions, onFrameCost, onCounts }) {
  let S = null, meter = null
  const reset = () => {   // console: window._enamel is the whole sim state, window._rates the rate meter
    S = makeSolution(buildLattice(), getTargets()); meter = createRateMeter()
    window._enamel = S; window._rates = meter
  }
  reset()

  let last = 0, acc = 0, lastCounts = 0
  const frame = ts => {
    const t0 = performance.now(), paused = isPaused()
    let dt = last ? (ts - last) / 1000 : 0
    last = ts
    if (dt > MAX_FRAME_DT) dt = MAX_FRAME_DT
    if (!paused) {
      acc += dt * STEPS_PER_SEC
      let n = Math.floor(acc); acc -= n
      if (n > MAX_STEPS_PER_FRAME) { n = MAX_STEPS_PER_FRAME; acc = 0 }
      const targets = getTargets()
      for (let k = 0; k < n; k++) { stepSolution(S, targets); meter.sample(S) }
    }
    drawEnamel(canvas, S, drawOptions())
    if (onCounts && ts - lastCounts > 250) { lastCounts = ts; onCounts({ ions: countIons(S), sites: countSites(S.lattice), rates: meter.rates() }) }
    if (!paused) onFrameCost?.(performance.now() - t0)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  return { reset }
}
