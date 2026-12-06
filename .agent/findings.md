# LTA 1 — Audit Findings

## Baseline State Verified
- Project root: `D:\LTA1` (`project.godot` config_version=5, `GL Compatibility`, `Jolt Physics`, `1280x720`, 1024px directional shadows, MSAA off).
- Existing scenes (10): `main.tscn`, `westhaven.tscn`, `player.tscn`, `civilian.tscn`, `police.tscn`, `house.tscn`, `storefront.tscn`, `public_building.tscn`, `hud.tscn`, `pause_menu.tscn`.
- Existing scripts (9): `player_controller.gd`, `third_person_camera.gd`, `civilian_controller.gd`, `police_controller.gd`, `wanted_system.gd`, `hud_controller.gd`, `pause_menu_controller.gd`, `building_config.gd`, `world_manager.gd`.
- Shared materials: 39 `.tres` files in `assets/materials/`.

## Issues Found & Resolved Prior to Continuation
1. `project.godot` had `4194341..4194343` (`F10..F12`) for `debug_wanted_1/2/clear` instead of `4194337..4194339` (`F6..F8`) — fixed, and `_ensure_input_actions()` updated to verify exact keys.
2. `storefront.tscn` upper windows overlapped `SignPlate` by ~28 cm — adjusted upper window height/Y (`4.35`, height `1.05`).
3. `Route_DowntownEast` and `Route_ParkLoop` intersected streetlight poles — adjusted waypoints to clear all poles.
4. `player_controller.gd` limb rotation blended smoothly on landing.

## Environment & Tooling Constraint
- Godot 4.7.2 executable is not on `PATH` and not in `C:\Program Files*`; user-profile paths (`Downloads`, `Desktop`, `AppData`) return `Access is denied` inside the workspace sandbox.
- `python` on `AppData\Local\Programs\Python` is likewise blocked by sandbox boundary (`resource unavailable`).
- Therefore, headless Godot export (`build/web/index.html`) and automated browser testing cannot execute inside this sandboxed terminal and must be documented honestly as `BLOCKED` / `NOT TESTED` with ready-to-run export presets, custom HTML shell, and `run_web_preview.ps1`.
