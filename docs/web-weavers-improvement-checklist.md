# Web Weavers improvement checklist

| Improvement | Code change | Automated verification | Live verification |
|---|---|---:|---|
| Idle / walk / run | Procedural pose controller now owns the rig each frame; relaxed arm baseline and corrected alternating run shoulder phase replace the backward imported arm cycle. Wall speed also feeds the movement/clip cadence. | Movement selection, stride, shoulder-phase, and wall-speed assertions pass. | Local QA showed idle and a run frame. Run arm direction still needs repeated full-gameplay visual review; no reliability rate measured. |
| Charged jump / jump | Charge pose now crouches with a wind-up arm position; takeoff pose reaches out and counters with the legs. | 6/6 jump cases; landing transitions 4/4; pose assertions pass. | Local QA showed one held charge pose and one airborne pose. Repeated success rate not measured. |
| Swing physics overhaul | Single-rope pendulum solver remains; dive capture now redirects the incoming velocity into the rope tangent to retain speed, including near-head-on catches, subject to the traversal speed cap. | 35/35 pendulum/capture checks cover constraint, phase, steering, pumping, tangent projection, retained speed, and speed cap. | Dive-to-swing momentum was verified in the pure solver helper, but not yet measured in repeated live catches. |
| Swing animations | Added attach, hang, pump, and release pose states; the active hand aims at the anchor; the free arm and knees counterbalance. | 5/5 swing clip-selection states plus transition checks pass. | Synthetic swing visibly attached and pumped; one sample per action. Repeatability not measured. |
| Wall cling, crawl, wall run | Wall run uses corrected opposite arm/leg phases; crawl now alternates a high reach and tucked push to avoid a swim stroke. | 3/3 state-selection cases; alternating pose implementation and vertical-speed assertions pass. | Stable wall-crawl QA setup is still incomplete; not counted as visually verified. |
| Glide, bank, brake, dive | Glide now uses a spread-wing body pose with bent legs and bank asymmetry. Dive pose was left unchanged per user feedback. | 7/7 state-selection cases; spread-wing and unchanged-dive assertions pass. | Local QA showed one glide frame with spread arms; dive preserved by code and test, not re-reviewed visually. |
| Zip, web shot, pull, hit reaction | Zip uses a single leading hand aimed at the target. Existing web-shot, pull, and hit reaction target logic remains connected to the shared procedural rig. | 2/2 zip cases plus target and pose implementation assertions pass. | Local QA showed one zip frame; shot, pull, and hit reaction not visually checked. |
| Settings | Responsive centered settings dialog, grouped controls, close buttons, and synchronized rebindable keys. | Layout and key-label assertions pass. | Previously opened and closed in gameplay QA; not retested in this pass. |
| Upgrade dialog | Fixed to viewport center. | Centering assertion passes. | Previously measured centered; not retested in this pass. |
| Ability HUD | Moved lower and capped to fit short viewports. | 5/5 viewport-height cases pass. | Previously checked in gameplay view; not retested in this pass. |

## Verification summary

- `node --check` passes for `web_weavers.js`, `web_weavers_animation.js`, and `web_weavers_swing.js`.
- `node --check` passes for the modified JavaScript. `git diff --check` passes.
- `node tests/web-weavers-animation.cjs`: 139/139 automated assertions pass. These include state selection, source/pose wiring, assets, layout, and mathematical swing capture cases; they are not 139 rendered gameplay trials.
- Local Chrome QA showed one sample each of run, charge, jump, glide, and zip. Wall crawl fixture did not produce a reliable visual state. No per-feature 90% rendered success rate has been established.
