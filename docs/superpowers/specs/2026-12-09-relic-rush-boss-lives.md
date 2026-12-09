# Relic Rush boss lives

## Approved behavior

- Every boss, including expansion frontier guardians, has three full health lives.
- Life one uses the boss's signature attack. Life two unlocks a second attack. Life three unlocks a third attack. Unlocked attacks remain available in later lives.
- Boss attacks receive a 1.35 damage multiplier on projectile, hazard, and contact paths before the existing late-game damage caps.
- The boss HUD communicates current life and the attack progression; each life transition announces the newly unlocked attack.

## Implementation boundaries

Reuse Relic Rush's existing attack patterns, simulation loop, boss health scaling, React UI, and current CSS style. Preserve boss defeat rewards and normal enemy behavior. Keep the JSX source authoritative and rebuild the browser JavaScript output from it.

## Additional approved run progression and boss behavior

- Keep a stable six-archetype roster: melee (normal), ranged (shooter), seeker (creeper), then Bombardier, Disruptor, and Juggernaut. The final three unlock at levels 26, 30, and 38. Do not spawn elites, Bulwarks, or Stalkers.
- Increase late-run pressure after level 30 with more frequent spawns and stronger attacks while preserving the existing enemy health curve.
- Phoenix Matrix can be selected once per run. Using its revive does not make the upgrade eligible again.
- When a boss appears, retain the regular enemies already in the arena. Stop new round spawns and level advances during the fight. Boss brood attacks summon real seeker minions. After the boss dies, keep progression locked until every retained enemy and minion is dead.
- Boss circular telegraphs create a visible explosion on impact and leave a brief damaging elemental ground patch based on the equipped world theme. Red impacts scatter into multiple smaller blasts; orange impacts stay a single blast.
- Add an elemental arena-wall boss attack that briefly confines the player to the current screen during the boss fight.
