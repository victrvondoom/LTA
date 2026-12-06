# LTA 1 — Manual Play & Browser Export Guide

## Quick Look: Immediate Localhost Browser Preview (No Godot Export Needed)

If you want to inspect Westhaven immediately in a desktop browser without exporting first:
- Start/use `.\preview\serve_preview.ps1 -Port 8065` and open `http://localhost:8065/` in Chrome or Edge.
- It renders the actual Westhaven town data (`preview/westhaven_data.json`), world-matching low-poly loading screen, waving protagonist beside the `WESTHAVEN` sign, 4 NPC traffic cars, living civilians, police chase, prototype briefcase loop, and `WASTED` / `RESPAWN`.

---

## Part 1: Export & Play LTA 1 in Your Web Browser (Full Godot Build)

1. **Open Godot 4.7.2 Stable** and import/open `D:\LTA1`.
2. **Verify Export Templates**:
   - In Godot top menu: `Editor -> Manage Export Templates...`
   - Ensure Godot 4.7.2 templates are installed (if not, click **Download and Install**).
3. **Export the Web Build**:
   - Open `Project -> Export...`
   - Select **Web** (`export_presets.cfg` is already pre-configured with GL Compatibility, single-threaded mode, and `res://assets/web/lta1_shell.html`).
   - Click **Export Project...** and save to `D:\LTA1\build\web\index.html`.
4. **Launch Local HTTP Preview Server**:
   - Open PowerShell in `D:\LTA1` and run:
     ```powershell
     .\run_web_preview.ps1
     ```
   - Your default browser will open `http://localhost:8060/index.html` (never open `index.html` directly via `file://`, because WebAssembly requires HTTP).
   - Keep Chrome/Edge Developer Tools (`F12 -> Console`) open to verify zero WebGL/WASM errors.

---

## Part 2: Playtest Checklist Inside Godot / Browser

1. **Boot & Title Menu**:
   - Watch the loading bar fill and transition into `LUXURY THEFT AUTO — LTA 1: WESTHAVEN`.
   - Open **SETTINGS** and test Mouse Sensitivity, Audio Volume, Control Guide toggle, and Fullscreen; check **CREDITS**.
2. **Opening Cinematic & Skip**:
   - Click **START GAME** -> watch the 5 shots (`Westhaven Arrival`, `Downtown`, `Maplewood & Park`, `Riverside`, `The Protagonist`) or click **Skip Intro [Space]**.
3. **Movement & Camera**:
   - Walk (`Ctrl + WASD`), jog (`WASD`), run (`Shift + WASD`), jump (`Space`), and orbit with the mouse.
   - Walk next to walls/corners to confirm the camera does not clip inside buildings.
4. **Explore Westhaven's 6 Districts**:
   - Start at **Downtown Public Plaza** -> explore **Main Street** storefronts -> **Maplewood** houses -> **Westhaven Park** fountain -> **Civic Center** (Town Hall, Police Station, Library, Fire Station) -> **Riverside** (cross both `MainBridge` and `SouthBridge`) -> **Industrial Corner**.
5. **Living Civilians**:
   - Walk near each of the 5 civilians: verify they pause, look toward you, step aside if you crowd them, and remain completely silent (no dialogue).
6. **The Westhaven Witness Loop**:
   - Go to **Industrial Corner** (`X=47, Z=91`, just inside the north gate off South Ave).
   - Approach the glowing gold-trimmed **Luxury Prototype Case** (`PRESS [E] TO TAKE PROTOTYPE CASE`) and press `E`.
   - Walk near a civilian (e.g., on South Ave or Downtown): observe their `!` alert reaction, toast notification, and **1-Star** Wanted level. Wait/walk past another witness while carrying to test **2 Stars**.
   - Move `> 42m` away from police officers out of sight until the `EVADING` countdown completes and clears your wanted stars, then press `E` to drop or reset the case.
7. **NPC Traffic, Car Collision & WASTED / Respawn**:
   - Watch the 4 colorful low-poly NPC traffic cars looping safely along Westhaven's road network (note: traffic is NPC-only and not drivable).
   - Step in front of a moving traffic car to test collision & the brick-red/cream `WASTED` screen, then press **RESPAWN** (or `Space`) to return safely to Downtown Public Plaza with 0 wanted stars.
8. **Wanted Debug Hotkeys & Pause Menu**:
   - Press `F6` (1 star / 1 officer), `F7` (2 stars / 3 flanked officers), `F8` (clear / return to patrol).
   - Click `II Pause` (or press `Esc`), test **Resume**, **Restart**, **Settings**, and **Return to Title**.
9. **Stop Server**: Press `Ctrl+C` in the PowerShell window running `run_web_preview.ps1`.
