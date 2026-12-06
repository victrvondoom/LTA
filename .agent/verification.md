# LTA 1 — Verification Record (`http://localhost:8065/` & `D:\LTA1`)

## 1. Post-Final-Edit Static & World Build Checks
- `node --check`: `lta_textures.js`, `lta_world.js`, and `preview.js` passed (`ALL_JS_SYNTAX_OK`).
- `LTAWorld.buildMetropolisWorld()`: `staticVerts: 996912`, `waterVerts: 4608`, `ferrisVerts: 16128`, `colliders: 55`, `jets: 5`, `soldiers: 8`, `cars: 12`, `shops: 4`, `banks: 1`, `ramps: 6`.
- `verify_lta1.ps1` (`task-1240`): **`14 PASSED, 0 FAILED`** across `project.godot`, `export_presets.cfg`, `assets/web/lta1_shell.html`, PowerShell scripts, `42` `.tres` materials, `18` `.tscn` scenes (`88` node-paths matched), `18` `.gd` scripts, `32` buildings, and waypoints (`0` overlaps).
- `assets/audio/`: Verified absent; procedural WebAudio / `AudioStreamWAV` fallback active cleanly (`0` 404 errors).

## 2. Live Autonomous Chrome `158.0.8127.108` Verification
- **`task-1214` (`qa_jet_flight_only.mjs`, post-final-edit)**: Exit `0`, `consoleErrors: []`, `pageExceptions: []`. Verified `CAR_5` driving (`promptVis: "none"`, `feat_06_car_driven.png`), Fort Westhaven gate entry, `"PRESS [E] TO STEAL F-99 VIPER FIGHTER"`, `[E]` cockpit boarding (`flying: "JET_3"` at `(-292, 0.06, 336)`), and airborne climb (`player.y: 16.9`, `100 KT · ALT 18m`) with `wanted: 5`, `helicopter.active: true`, `policeCruisers: 4`, `soldiersAlive: 8` (`feat_07_jet_airborne.png`).
- **`task-1099` (`qa_metropolis.mjs`, pre-`JET_3` coordinate move)**: Exit `0`, `0` errors, `1.4 FPS` (`737.03 ms` CPU SwiftShader) — Dusk/Day/Night sky transitions, Harbor Bridge, Arena & Ferris Wheel menu, `3★` Helicopter + Cruisers, `5★` Military Lockdown, Full Map (`mapOpenSnap: true`).
- **`task-1135` (`qa_features.mjs`, pre-`JET_3` coordinate move)**: Exit `0`, `0` errors — Shop `[1]`/`[2]` buys (`$1500 -> $1000`, `hasRifle: true`), Shop Robbery cutscene (`$5500`, `2★`), Bank Heist cutscene (`$30500`, `3★`, Helicopter), Bayfront Pier, and Military soldier damage (`hp: 100 -> 64`).

## 3. Blocked / Not Tested
- Native Godot 4.2/4.7.2 Web/Desktop export and live Windows hardware GPU FPS remain `BLOCKED / NOT TESTED` from terminal (export setup deferred by user).
