# LTA 1 — Function & System Catalog (`preview/` & `scripts/`)

## 1. WebGL 2.0 Metropolis Preview (`preview/`)

- **Procedural PBR Texture Array & Water/Sky Shaders (`preview/lta_textures.js`)**:
  - Builds `16` `256×256` RGBA procedural PBR material layers into a WebGL2 `TEXTURE_2D_ARRAY` (`sampler2DArray`) for crisp crisp facades (skyscrapers, lit night glass, mullions, limestone, brick, asphalt, sidewalk, auto-glass, neon strips, military concrete, metal) with fast startup.
  - Dedicated animated Fresnel Bay Water shader and Atmospheric Sky Dome (`DUSK`, `DAY`, `NIGHT`, `DYNAMIC`) cycled via `[T]` or `#btn-time-mode` / `#btn-cycle-time-menu`.
- **1600×1600m Metropolis Builder (`preview/lta_world.js`, `window.LTAWorld`)**:
  - `buildMetropolisWorld()`: Generates Downtown Financial District (Maze/Empire/San Coast style stepped towers), West Commercial Strip, Bayfront East Peninsula connected by 2 illuminated suspension bridges, Neon Concert Arena, rotating **Ferris Wheel** (`ferrisVerts`: `16,128` floats), **6 Stunt Ramps** (`STUNT_RAMPS`), **4 Shops** (`SHOP_PLAZA`, `SHOP_CAFE`, `SHOP_TECH`, `SHOP_HARBOR`), **National Bank** (`BANKS[0]` at `(-62, 58)` / `( -62, 35 )` prompt), **12 Cars** (`CAR_1..CAR_12`), **5 Jets** (`JET_1..JET_5`, `JET_3` positioned at `(-292, 336)` near the east apron), and **Fort Westhaven Military Base** (`x: -580..-265, z: 240..560`) manned by `8` armed soldiers (`SOLDIER_SPAWNS` `MIL_1..8`).
  - Helpers: `groundHeight(x, z)`, `inMilitaryBase(x, z)`, `isLandSurface(x, z)`, `rampInfoAt(x, z)`.
- **Core Game Loop, Physics, Combat, Heists & Radar (`preview/preview.js`)**:
  - **Game States & Cutscenes (`[M01]`–`[M05]`, `[M17]`)**: `setGameState(next)` + letterboxed cutscene system (`inCutscene`, `#cut-top`/`#cut-bot`, `Space` skip) for Shop Robbery (`+$4,500`, `2★`), Bank Heist (`+$25,000`, `3★`), and slow-motion Stunt Jumps.
  - **Economy, Shops & Combat**: `[1]` Snack (`-$50`, `+40 HP`), `[2]` Tactical Rifle + Armor (`-$450`, `100 HP`, `hasRifle: true`), `[E]` Shop Robbery / Bank Heist / Vehicle Entry; `handleFight()` (`[F]` / Left Click / `#btn-fight`) engages melee or rifle fire (`soldiersAlive`, `#hurt-flash` feedback).
  - **Driving, Shatter & Flight (`stepDriving`, `stepJet`)**: Glass-break theft burst on entry (`#prompt` explicitly hidden while driving/flying), dynamic headlight cone, drift particles, water swimming/buoyancy, and `JET_1..JET_5` runway acceleration (`W`) + climb (`Space`) / dive (`Ctrl`) aerodynamics.
  - **Minimap & Fast Travel (`[M18]`)**: Live `#minimap-canvas` (`162×162`), `#fullmap-overlay` (`600×600`), and `fastTravel()` buttons (`#warp-plaza`, `#warp-bank`, `#warp-shop`, `#warp-arena`, `#warp-mil`).
  - **5-Star Police & Military Lockdown (`[M16]`, `[M19]`)**: `wanted` scales `0..5` stars; `P_CAR_1..4` patrol/pursue on roads; Police Helicopter deploys for `wanted >= 3`; crossing `inMilitaryBase()` locks `5★ MILITARY LOCKDOWN` and engages soldiers.
  - **Inspection Hook**: `window.__lta1Debug()` exposes `gameState`, `assetsReady`, `audioUnlocked`, `timePreset`, `wanted`, `fullMapOpen`, `inCutscene`, `cutsceneType`, `player` (`x, y, z, yaw, hp, cash, hasRifle, swimming, driving, flying`), `inMilitaryBase`, `camYaw`, `helicopter`, `policeCruisers`, `soldiersAlive`, `jetsCount`, `shops`, and `bank`.

## 2. Godot 4.7.2 Project (`scenes/` & `scripts/`)

- `scripts/systems/wanted_system.gd`: Extended `MAX_WANTED_LEVEL = 5` to mirror the `0..5★` pursuit ladder.
- `scripts/world/world_manager.gd`: Supports `0..5★` stepping via `F7`, triggers `PoliceHelicopter` at `>= 3` wanted stars, manages `CAR_5`, WASTED/Respawn, and audio loops.
- `scripts/ui/hud_controller.gd`: Updated wanted HUD display across `0..5★` stars alongside driving controls (`DriveSteerPad`, `DriveActions`, `SpeedLabel`).
- `scripts/systems/audio_sfx.gd`, `scripts/world/traffic_car.gd`, `scripts/world/police_helicopter.gd`, `scripts/player/`, `scenes/`: Preserved cleanly and verified `14/14` statically via `verify_lta1.ps1`.
