# Web Weavers improvement checklist

| Improvement | Code change | Automated verification | Live verification |
|---|---|---:|---|
| Walk | R15 T-pose arm baseline lowered; procedural alternating stride and root bounce now set final joint targets after each GLB frame. | 4/4 movement-state cases; gait amplitude assertions pass. | One flat-ground Chrome sample showed `Walk`, speed 6.5, and alternating leg motion. |
| Run | Larger leg stride, forward lean, faster cadence, and restrained counter-swing use the final R15 pose. | Run selection, distinct stride, and playback-rate checks pass. | One flat-ground Chrome sample showed `Run`, speed 13, with a visibly longer stride. |
| Charged jump / jump | Charge compresses the rendered rig; takeoff, rise, fall, and landing select separate clips and pose overlays. | 6/6 jump cases; landing transitions 4/4; pose assertions pass. | Chrome QA showed crouch charge and an airborne takeoff. One sample per state; repeated success rate not measured. |
| Swing physics overhaul | Removed the previous multi-assist/reel/timing solver and replaced it with a single-rope pendulum solver: gravity, tangential pumping, steering, rope constraint, speed cap, collision, ground landing, and momentum-preserving release. | 32/32 simulated pendulum cases cover constraint, speed cap, phase, steering, and pumping. Old solver paths are asserted absent. | QA-only synthetic attachment showed rope/pose; W selected `Swing_Pump`; releasing traversal selected `Swing_Release` and returned to air. A QA setup beside a real city building found a valid anchor and returned `anchor attached`; normal keyboard targeting remains to be checked with a clean uninterrupted play session. |
| Swing animations | Added attach, hang, pump, and release pose states; the active hand aims at the anchor; the free arm and knees counterbalance. | 5/5 swing clip-selection states plus transition checks pass. | Synthetic swing visibly attached and pumped; one sample per action. Repeatability not measured. |
| Wall cling, crawl, wall run | Existing state poses animate grip, alternating reach, and sprint stride; preserved on the shared final-pose path. | 3/3 state-selection cases pass. | Not visually checked in this pass. |
| Glide, bank, brake, dive | Existing deploy, glide, turn, brake, and dive states remain wired to the pose system. | 7/7 state-selection cases pass. | Not visually checked in this pass. |
| Zip, web shot, pull, hit reaction | Existing target aim and action poses remain wired; zip and projectile strands follow their target/hand. | 2/2 zip cases and implementation assertions pass. | Not visually checked in this pass. |
| Settings | Responsive centered settings dialog, grouped controls, close buttons, and synchronized rebindable keys. | Layout and key-label assertions pass. | Previously opened and closed in gameplay QA; not retested in this pass. |
| Upgrade dialog | Fixed to viewport center. | Centering assertion passes. | Previously measured centered; not retested in this pass. |
| Ability HUD | Moved lower and capped to fit short viewports. | 5/5 viewport-height cases pass. | Previously checked in gameplay view; not retested in this pass. |

## Verification summary

- `node --check` passes for `web_weavers.js`, `web_weavers_animation.js`, and `web_weavers_swing.js`.
- `node tests/web-weavers-animation.cjs`: 130/130 automated state, implementation, asset, layout, and pendulum assertions pass. These are not 130 rendered gameplay trials.
- Manual Chrome QA used the actual Three.js game view. Walk, run, charged jump, jump, synthetic swing attach, pump, and release were seen once each; the real city anchor finder attached once in QA.
- The user-requested 90% or 100% per-feature rendered reliability has not been measured. Normal keyboard swing targeting, wall movement, glide/dive, zip, web-shot, and hit reaction still need visual gameplay checks.
