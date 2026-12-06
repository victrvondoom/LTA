# LTA 1 — Browser & Gameplay Test Plan (`http://localhost:8065/`)

Verification status taxonomy: `PASS`, `FAIL`, `NOT TESTED`, `BLOCKED`.

## 1. Post-Final-Edit Static, Syntax & Geometry Suite (`D:\LTA1`)

| Check | Status | Verified Result |
|---|---|---|
| `node --check d:\LTA1\preview\lta_textures.js` | **PASS** | `0` syntax errors (`ALL_JS_SYNTAX_OK`). |
| `node --check d:\LTA1\preview\lta_world.js` | **PASS** | `0` syntax errors (`ALL_JS_SYNTAX_OK`). |
| `node --check d:\LTA1\preview\preview.js` | **PASS** | `0` syntax errors (`ALL_JS_SYNTAX_OK`). |
| `LTAWorld.buildMetropolisWorld()` node run | **PASS** | `staticVerts: 996912`, `waterVerts: 4608`, `ferrisVerts: 16128`, `colliders: 55`, `jets: 5`, `soldiers: 8`, `cars: 12`, `shops: 4`, `banks: 1`, `ramps: 6`. |
| `verify_lta1.ps1` (`task-1240`) | **PASS** | **`14 PASSED, 0 FAILED`** across `project.godot`, `export_presets.cfg`, `lta1_shell.html`, PowerShell ASTs, `42` `.tres` files, `18` `.tscn` scenes (`88` node-paths), `18` `.gd` scripts, `32` buildings, `0` waypoint overlaps. |
| `assets/audio/` check | **VERIFIED ABSENT** | No `.ogg` files present; procedural WebAudio / `AudioStreamWAV` fallback runs cleanly (`0` 404s). |

## 2. Live Autonomous Chrome `158.0.8127.108` QA Suite (`http://localhost:8065/`)

| Script & Run ID | Scope & Timing vs Final Edit | Status | Key Observations |
|---|---|---|---|
| `qa_metropolis.mjs` (`task-1099`) | Pre-`JET_3`-reposition (`1280×720`, SwiftShader) | **PASS** | `0` errors; `1.4 FPS` (`737.03 ms` CPU SwiftShader); verified Dusk/Day/Night sky transitions, Harbor Bridge, Neon Arena, Ferris Wheel, `3★` Helicopter + Cruisers, `5★` Military Lockdown, Full Map (`mapOpenSnap: true`). |
| `qa_features.mjs` (`task-1135`) | Pre-`JET_3`-reposition (`1280×720`, SwiftShader) | **PASS** | `0` errors; verified Shop `[1]`/`[2]` buys (`cash: $1500 -> $1000`, `hasRifle: true`), Shop Robbery Cutscene (`$5500`, `2★`), Bank Heist Cutscene (`$30500`, `3★`, Helicopter active), Bayfront Pier, `5★` Military Gate Breach & soldier shooting (`hp: 100 -> 64`). |
| `qa_jet_flight_only.mjs` (`task-1214`) | **Post-final-edit** (`1280×720`, SwiftShader) | **PASS** | `0` errors; verified `CAR_5` steal/drive + hidden prompt fix (`driving: "CAR_5", promptVis: "none"`), Fort Westhaven gate approach -> `"PRESS [E] TO STEAL F-99 VIPER FIGHTER"` -> `[E]` cockpit board (`flying: "JET_3"` at `(-292, 0.06, 336)`) -> takeoff with `5★` Helicopter & `4` cruisers (`100 KT`, `ALT 18m`, `player.y: 16.9`). |
| Godot Native Web/Windows Export | Deferred by user to later | **BLOCKED / NOT TESTED** | Godot executable sits outside workspace sandbox. |
