# Web Weavers improvement checklist

| Improvement | Code change | Automated verification | Live verification |
|---|---|---:|---|
| Idle / walk / run | Procedural pose controller owns the rig each frame. Idle has a relaxed asymmetric stance; walk/run arms counter-swing the opposite leg with a stronger sprint arc. | Movement selection, opposite-phase shoulder, stride, and idle-pose assertions pass. | Local QA showed one run sample. Arm direction still needs repeated full-gameplay visual review; no reliability rate measured. |
| Charged jump / jump | Charge compresses the legs and winds the arms back asymmetrically; takeoff reaches forward and counters with the legs. | 6/6 jump cases; landing transitions 4/4; pose assertions pass. | Local QA showed one charge sample. Repeated success rate not measured. |
| Swing physics overhaul | Single-rope pendulum solver remains; dive capture now redirects the incoming velocity into the rope tangent to retain speed, including near-head-on catches, subject to the traversal speed cap. | 35/35 pendulum/capture checks cover constraint, phase, steering, pumping, tangent projection, retained speed, and speed cap. | Dive-to-swing momentum was verified in the pure solver helper, but not yet measured in repeated live catches. |
| Swing animations | Added attach, hang, pump, and release pose states; the active hand aims at the anchor; the free arm and knees counterbalance. | 5/5 swing clip-selection states plus transition checks pass. | Synthetic swing visibly attached and pumped; one sample per action. Repeatability not measured. |
| Wall cling, crawl, wall run | Fixed an out-of-scope `speed` reference that threw during climb animation updates. Wall run counter-swings the arms; crawl alternates a reach and brace while keeping the legs tucked. QA fixtures isolate the Wall_Run state and clear state from previous poses. | 3/3 state-selection cases; climb velocity, pose, and fixture-isolation assertions pass. | Local QA entered `Wall_Crawl` and `Wall_Run` and showed one low-scale sample of each. No repeated in-gameplay reliability rate measured. |
| Glide, bank, brake, dive | Glide now uses a spread-wing body pose with bent legs and bank asymmetry. Dive pose was left unchanged per user feedback. | 7/7 state-selection cases; spread-wing and unchanged-dive assertions pass. | Local QA showed one glide frame with spread arms; dive preserved by code and test, not re-reviewed visually. |
| Zip, web shot, pull, hit reaction | Zip uses a single leading hand aimed at the target. Existing web-shot, pull, and hit reaction target logic remains connected to the shared procedural rig. | 2/2 zip cases plus target and pose implementation assertions pass. | Local QA showed one zip frame; shot, pull, and hit reaction not visually checked. |
| Settings | Responsive centered settings dialog, grouped controls, close buttons, and synchronized rebindable keys. | Layout and key-label assertions pass. | Previously opened and closed in gameplay QA; not retested in this pass. |
| Upgrade dialog | Fixed to viewport center. | Centering assertion passes. | Previously measured centered; not retested in this pass. |
| Ability HUD | Moved lower and capped to fit short viewports. | 5/5 viewport-height cases pass. | Previously checked in gameplay view; not retested in this pass. |

## Verification summary

- `node --check web_weavers.js` and `git diff --check` pass.
- `node tests/web-weavers-animation.cjs`: 140/140 automated assertions pass. These cover state selection, source/pose wiring, assets, layout, and mathematical swing capture; they are not rendered gameplay trials.
- Local Chrome QA confirmed one sample each of run, charge, jump, glide, zip, `Wall_Crawl`, and `Wall_Run`. These are low-scale single-frame pose checks; the swing and dive-to-swing momentum paths have not had repeated visual gameplay trials in this pass.
- No per-feature 90% rendered success rate has been established. The automated 100% result applies only to the 140 code and math assertions.
