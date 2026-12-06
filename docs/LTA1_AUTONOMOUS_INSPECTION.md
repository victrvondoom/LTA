# LTA 1 — Autonomous Live Browser Inspection Report (`[M30-AUTONOMOUS-INSPECTION]`)

- **Browser Used**: Independent isolated `Chrome/158.0.8127.108` (`--headless=new` with SwiftShader WebGL and a fresh temporary profile under scratch — zero interference with personal Chrome profile).
- **URL Tested**: `http://localhost:8065/` (served by `preview/serve_preview.ps1`, `task-440`).
- **Viewport**: `1280x720`.
- **Console Errors**: `0` console error logs; **1 uncaught Promise exception** observed in `preview/preview.js` (`WrongDocumentError: The root document of this element is not valid for pointer lock` from unguarded `canvas.requestPointerLock()`).
- **Failed Network Requests**: `0`.

## Steps Performed & Observed Results
1. **Boot / Loading (`m30_01_loading.png`)**: WebGL canvas appeared **pitch black** (`300x150` default until `westhaven_data.json` finished and `requestAnimationFrame(loop)` started inside the `fetch` callback), with no 3D sky or multi-district camera tour (`loadingCameraChanged: false` across sampled boot window).
2. **Title Menu (`m30_02_title.png`)**: Sunlit Downtown Plaza rendered (`GROCERY`, `COFFEE SHOP`, `STARLIGHT DINER`), protagonist waving near `WESTHAVEN` sign, central card overlapped part of the town sign.
3. **Intro & Skip (`m30_03_intro.png`)**: Elevated town overview appeared cleanly; `Skip Intro [Space]` entered active Downtown gameplay.
4. **Pause State Mismatch (`m30_04_play_downtown.png` -> `m30_05_paused.png`)**: Clicking `II Pause` opened central `LTA 1 — PAUSED` modal while top-left HUD button **continued to display `II Pause`** (`pauseBtnText: "II Pause"` while `pauseVisible: true`).
5. **Entity Visibility Audit (`m30_04`..`m30_08`)**:
   - **Traffic Cars**: `0` visible anywhere in Downtown or Main Street.
   - **Police Officers**: `0` visible anywhere in Downtown; pressing `F7` (`wanted2`) lit both gold stars (`#ffd12e`) while HUD immediately showed **`EVADING: 10s`** in middle of Downtown because no officer was within `42m`.
   - **Civilians**: `0` visible along Main Street sidewalks.
   - **Root Cause Confirmed in `preview/westhaven_data.json`**: Every route array under `trafficLoops`, `polRoutes`, and `civRoutes` was serialized as a **1D flattened array of numbers** (`[-77.5,-77.5,77.5,-77.5,...]`) instead of `[[x, z], ...]` pairs, causing `pts[0][0]` in `preview/preview.js` to evaluate to `undefined` (`NaN` positions for all 4 cars, 3 police officers, and 5 civilians!).
6. **Camera & Movement Audit (`m30_06_main_street.png`, `m30_07_turn_left.png`)**:
   - `KeyW`/`KeyA`/`KeyS`/`KeyD` moved protagonist; holding `KeyA` turned the protagonist 90° left while the camera stayed frozen at `camYaw = 0` (`m30_07_turn_left.png`).
   - Physical `ArrowUp` key produced **no movement** (`arrowUpHashDelta: false`).
   - Interactive on-screen controls (`dpad`, `wasdToggle`, `jumpBtn`, `runBtn`, `controlModeBtn`) and `F9` diagnostics were **not implemented** (`false`).
7. **Collision / WASTED**: Could not trigger naturally during M30 because all 4 traffic cars spawned at `NaN` coordinates.
