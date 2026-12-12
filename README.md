 LTA : Westhaven Metropolis

**LTA 1** is a browser-accessible, third-person open-world action sandbox set in a textured **1600×1600m Waterfront Metropolis** ("Westhaven") rendered immediately on **`http://localhost:8065/`** via **WebGL 2.0**, alongside the **Godot 4.7.2 Stable** (**GDScript**, **GL Compatibility**, **Jolt Physics**) source project in `D:\LTA1`.

## Godot movement and surface detail

The native game uses separate hip, knee, and ankle pivots for the protagonist. The stride advances only while the player actually travels, so pushing into a wall does not loop the run in place. Slow walk and sprint keep their existing speeds and have different poses. Player and pedestrian shapes are rounded, with shared tiled material detail on major streets, paving, lawns, plaster walls, and the river. The renderer remains GL Compatibility; this is not a photorealistic asset replacement.

Verify the native movement with Godot 4.7.2 after importing the project:

```sh
godot --headless --path . --script tests/native_gait_test.gd
```

## New in the Westhaven browser preview

- Nolan and moving pedestrians now have separate walk and sprint poses, with knees, ankles, opposite arm swing, and a smooth return to standing. Stride timing uses actual travel after collisions, not held keys. Gameplay movement speeds have not changed.
- Original character meshes retain their smooth shading, with varied face shapes, jean seams and sleeve folds. A single batched pass adds soft contact shadows under nearby people.
- In the opening district, switch **Sky** to **Night** for warm promenade lamps and pink/blue storefront lighting. Brickwork, recessed windows, asphalt and sidewalk joints have revised surface detail. Wet-road highlights respond to nearby lights; they are not mirror reflections.
- These changes are for the WebGL preview, not the separate Godot export. Run the browser-specific regression suite with `node --test tests/*.test.cjs`.

## Highlights Implemented in the Live WebGL 2.0 Preview (`http://localhost:8065/`)

- **Textured PBR Waterfront Metropolis (`preview/lta_textures.js`, `preview/lta_world.js`)**:
  - `16` procedural `256×256` PBR surface layers packed into WebGL2 `TEXTURE_2D_ARRAY` (`996,912` static vertex floats, `55` building colliders) with Early-Z land-before-water depth ordering and back-face culling.
  - Stepped downtown skyscrapers (Maze/Empire/San Coast towers, mullioned glass facades, Art Deco limestone, lit night windows), two illuminated suspension bridges, **Bayfront Neon Arena**, spinning **Ferris Wheel** (`16,128` floats), **6 Stunt Ramps**, and **Fresnel-reflective Bay Water** (`4,608` floats) with swimming & buoyancy physics.
  - Switchable lighting & atmospheric sky dome (`[T]`): `DUSK`, `DAY`, `NIGHT`, and `DYNAMIC`.
- **Corner Radar Minimap & Westhaven Map**:
  - Live `162×162px` bottom-left Radar (`#minimap-canvas`) showing roads, buildings, player heading, police, storable shops/bank, and the red Fort Westhaven perimeter.
  - Tap **Map** or the radar, then tap the **Crestmont Heights** pin or any reachable point to set a GPS destination. The purple route follows land and bridges, reroutes as you move, and appears on the radar. Setting a route never teleports the player or changes the wanted level.
- **Original LTA Shield Logo, Loading Screen & Mini-Cutscenes (`preview/index.html`, `preview/preview.js`)**:
  - The browser opens on a centered original `LTA` crest and a thin 1%–100% startup bar. Play as **Nolan Hayes**. Cinematic letterboxed cutscenes (`#cut-top` / `#cut-bot`, `Space` skip) for **Shop Robbery**, **$25,000 National Bank Heist**, and slow-motion **Stunt Jumps**.
- **Shops (`[1]/[2]` & `[E]`), Vehicles (`CAR_1..12`), Combat (on-screen Fight or click) & Fort Westhaven Airbase (`JET_1..5`)**:
  - **4 Shops** (`SHOP_PLAZA`, `SHOP_CAFE`, `SHOP_TECH`, `SHOP_HARBOR`): buy **Energy Snack** (`[1]`, `-$50`, `+40 HP`), buy **Tactical Rifle + Armor** (`[2]`, `-$450`, `100 HP`, unlocks Rifle), or press `[E]` to rob for cash + `2★`.
  - **Drivable Vehicles**: Press `[E]` to smash the auto-glass window with 3D ice-blue shard particles, drive with chassis pitch/roll lean, headlight cones, drift tire smoke, and safe exit.
  - **5-Star Police Escalation & Fort Westhaven Military Base (`5 Jets`, `8 Soldiers`)**: Stealing/fighting/robbing escalates up to `5★`, dispatching cruisers (`P_CAR_1..4`), an overhead **Police Helicopter** (`wanted >= 3`) with searchlight beam cone, and instant **`5★ MILITARY LOCKDOWN`** with live-firing soldiers (`MIL_1..8`) and **5 stealable/flyable jets (`JET_1..5`)** inside Fort Westhaven (`x: -580..-265, z: 240..560`).

## Controls

| Action | Input |
|---|---|
| Walk / Drive / Steer | Arrow keys or the on-screen arrows. In a car, ↑ accelerates, ↓ brakes, and ← / → steer. |
| Run / Jump / Climb (Jet) | Hold `Shift` or `RUN` / `Space` (`CLIMB ↑` in Jet, `Ctrl` or `DIVE ↓` to dive) |
| Interact | `E` or the labelled button for entering, exiting, fighting a Crestmont guard, or collecting cash. |
| Shop Purchase | `[1]` Snack (`$50`), `[2]` Tactical Rifle + Armor (`$450`) |
| Combat | Tap **Fight** or click the game view. |
| Map / Sky / Pause | Tap **Map** or the radar, use the Sky button, or tap **Pause**. |
| Wanted & Traffic Debug | `F6` (`1★`), `F7` (`2–5★` + Helicopter), `F8` (Clear Wanted), `F9` (Traffic Diag) |

## Verification & Running Locally

- **Live Preview Server**: `http://localhost:8065/` via `.\preview\serve_preview.ps1`.
- **Syntax & World Checks (Post-Final-Edit)**: `node --check` passed on `lta_textures.js`, `lta_world.js`, and `preview.js` (`ALL_JS_SYNTAX_OK`); `LTAWorld.buildMetropolisWorld()` verified `996,912` static vertex floats, `55` colliders, `5` jets, `8` soldiers, `12` cars, `4` shops, `1` bank, `6` ramps.
- **Godot 4.7.2 Static Suite (`verify_lta1.ps1`, Post-Final-Edit)**: Passed **`14 / 14`** checks (`42` `.tres` materials, `18` `.tscn` scenes, `18` `.gd` scripts, `88` `@onready` node-paths matched, `32` buildings, `0` waypoint overlaps).
- **Automated Headless Chrome `158` QA**:
  - `task-1099` (`qa_metropolis.mjs`, pre-`JET_3`-reposition): `0` errors (`1.4 FPS` / `737.03 ms/frame` in CPU SwiftShader) — verified Dusk/Day/Night sky transitions, Harbor Bridge, Arena & Ferris Wheel menu/world, `3★` Helicopter + cruisers, `5★` Military Lockdown, Full Map (`mapOpenSnap: true`).
  - `task-1135` (`qa_features.mjs`, pre-`JET_3`-reposition): `0` errors — verified `[1]`/`[2]` shop buys (`$1500 -> $1000`, `hasRifle: true`), Shop Robbery cutscene (`$5500`, `2★`), Bank Heist cutscene (`$30500`, `3★`, Helicopter active), Bayfront Pier, and Military gate breach (`wanted: 5`, soldier damage `hp: 100 -> 64`).
  - `task-1214` (`qa_jet_flight_only.mjs`, **post-final-edit**): `0` errors — verified `CAR_5` driving & prompt fix (`driving: "CAR_5", promptVis: "none"`), `JET_3` prompt & boarding (`flying: "JET_3"`), `5★` Police Helicopter + `4` cruisers, and airborne takeoff (`100 KT`, `ALT 18m`, `y: 16.9`).
- **Godot 4.2/4.7.2 Web/Windows Binary Export**: `BLOCKED / NOT TESTED` from terminal (export preset setup deferred by user; open `D:\LTA1` in Godot to export). See [LTA1_VERIFICATION_REPORT.md](file:///d:/LTA1/docs/LTA1_VERIFICATION_REPORT.md).

### Crestmont Heights (browser preview)

Open **Map** and tap the **Crestmont Heights** pin (or the matching destination button). Tap
**Back to game** and follow the purple GPS route to North Avenue. The map never moves Nolan.
Park near Waverly House or Sterling House, press **E** or tap **Fight Guard** near the bodyguard,
and walk through the unlocked door. Press **E** or tap **Collect Cash** by the table. Each
house has its own reward, collectible once per page session.
