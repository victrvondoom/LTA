# LTA 1 — Autonomous Browser QA Test Report

- **Target URL**: `http://localhost:8065/` (`preview/serve_preview.ps1`, `task-440`)
- **Browser Engine**: Isolated headless `Chrome/158.0.8127.108` (`1280×720`, SwiftShader WebGL)

## Summary of Runs

| Run ID | Script | Timing vs Final Code Edit | Exit Code | Console Errors / Exceptions | Verified Scope |
|---|---|---|---|---|---|
| `task-1099` | `qa_metropolis.mjs` | Pre-`JET_3`-reposition | `0` | `0` / `0` | Metropolis geometry/textures, Dusk/Day/Night sky transitions, Harbor Bridge, Neon Arena, Ferris Wheel, `3★` Helicopter + Cruisers, `5★` Military Lockdown, Full Map (`mapOpenSnap: true`); CPU SwiftShader measured `1.4 FPS` (`737.03 ms/frame`). |
| `task-1135` | `qa_features.mjs` | Pre-`JET_3`-reposition | `0` | `0` / `0` | Shop `[1]` Snack + `[2]` Rifle purchase (`cash: $1500 -> $1000`, `hasRifle: true`), Shop Robbery cutscene (`$5500`, `2★`), Bank Heist cutscene (`$30500`, `3★`, Helicopter active), Bayfront Arena Pier, and Fort Westhaven Gate `5★` soldier damage (`hp: 100 -> 64`, `policeCruisers: 4`). |
| `task-1214` | `qa_jet_flight_only.mjs` | **Post-final-edit** (`lta_world.js` `JET_3` moved to `(-292, 336)`) | `0` | `0` / `0` | `CAR_5` driving & prompt-hide verification (`driving: "CAR_5"`, `promptVis: "none"`), `JET_3` proximity prompt (`"PRESS [E] TO STEAL F-99 VIPER FIGHTER"`), cockpit boarding (`flying: "JET_3"`), and airborne climb (`y: 16.9`, `100 KT · ALT 18m`) alongside `5★ MILITARY LOCKDOWN` Helicopter & `4` cruisers (`feat_07_jet_airborne.png`). |
| `task-1240` | `verify_lta1.ps1` | **Post-final-edit** | `0` | N/A (Static) | `14 PASSED, 0 FAILED` across all `18` `.tscn` scenes, `18` `.gd` scripts, `42` `.tres` materials, and Westhaven geometry. |
| Native Export | Godot 4.7.2 | N/A | N/A | N/A | `BLOCKED / NOT TESTED` — Godot executable outside workspace; deferred by user. |
