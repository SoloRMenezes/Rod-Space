# Vaelwyn Mini optimization passes

Chrome headless, Metal, fresh profile, local asset server. Frame times are RAF averages during a short Hollowmere play session. Results vary with machine load. The first baseline did not gate the same assets.

| Pass | Change | Menu / frame / FPS | Published | Next bottleneck |
| --- | --- | --- | --- | --- |
| Baseline | Original build | 1.46s / 18.03ms / 55 | Existing | Incomplete loading gate |
| 1 | Gate decoded assets and fix tool atlas loading | 2.51s / 18.80ms / 53 | 7624cfc | HUD redraws |
| 2 | Limit HUD and minimap redraws | 2.74s / 18.61ms / 54 | 8ffac75 | Boot main-thread work |
| 3 | Yield world generation and coalesce progress updates | 2.35s / 18.51ms / 54 | dab2074 | Static transforms |
| 4 | Cache static world transforms | 2.34s / 17.07ms / 59 | d540208 | Shadow refresh work |
| 5 | Refresh shadow maps at 30 Hz, invalidate on scene changes | 2.34s / 16.99ms / 59 | 8e899fb | Animation transfer size |
| 6 | Serve lossless gzip animation copies with original fallback | 2.60s / 17.94ms / 56 | Release containing this log | Remaining asset duplication |
| 7 | Share identical outfit and character models | 2.71s / 17.49ms / 57 | Release containing this row | Remaining render calls |
| 8 | Cache equipment stats until gear changes | 2.38s / 17.32ms / 58 | Release containing this row | Remaining boot parsing and draw calls |
| 9 | Yield during terrain batch construction | 2.12s / 16.99ms / 59 | Release containing this row | Longest terrain planning task |
| 10 | Async terrain planning, reverted after slower boot | 2.91–3.01s / 18.32–21.84ms / 46–55 | Reverted | Terrain planning |

Pass 6 reduced measured transfer from 41.12 MB to 34.18 MB. With Chrome set to 50 Mbps and 30ms latency, menu time changed from 7.82s to 7.24s. Local unthrottled boot was slower than pass 5 in this run.

Pass 9 boot long tasks totaled 1.51s versus 1.69s in the preceding comparison; longest task 684ms versus 713ms.

Pass 10 was reverted. Pass 9 repeat runs reached the menu in 2.14–2.52s, compared with 2.91–3.01s for pass 10.
| 11 | Resolve transition fog relative to the game deployment | 2.13s / 16.83ms / 59 | Release containing this row | No further verified high-impact change |
