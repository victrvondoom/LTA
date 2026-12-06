# LUXURY THEFT AUTO — LTA 1: The Westhaven Experience

## Product Brief

- **Full Title**: LUXURY THEFT AUTO — LTA 1
- **World**: Westhaven (a compact 400m × 400m fictional American small town)
- **Subtitle**: *The Town That Notices You*
- **Genre**: Lightweight third-person low-poly open-world sandbox starter game
- **Target Platforms**: Desktop Web Browser (WebAssembly / WebGL 2.0) primary; Windows 11 desktop secondary
- **Engine & Renderer**: Godot 4.7.2 Stable, GDScript, GL Compatibility, Jolt Physics

## Core Gameplay Loop

1. **Boot & Title**: Browser warmup -> LTA 1 Title Menu (`START GAME`, `SETTINGS`, `CREDITS`).
2. **Opening Introduction**: 5-shot (~18s) skippable Westhaven tour ending behind the protagonist in Downtown Public Plaza.
3. **Free-Roam Exploration**: Walk (`Ctrl`), jog, run (`Shift`), and jump (`Space`) across 6 connected districts (Downtown, Maplewood, Westhaven Park, Civic Center, Riverside, Industrial Corner).
4. **Living Town Awareness**: 5 distinct silent civilians run district routines, pause, turn to notice the protagonist, and politely step aside when approached closely.
5. **The Westhaven Witness Loop**:
   - Approach the stylized **Luxury Prototype Case** at Industrial Corner Workshop's entrance and press `E` to take it.
   - Nearby civilians with line-of-sight react (`!`) and trigger a **1-star** wanted alert (escalating up to **2 stars** max if spotted again while carrying).
   - Evade the responding police officers (`> 48m` outside line-of-sight for 10 seconds) to clear the wanted level, see the escape confirmation, and drop/reset the case cleanly.

## Strict Scope Boundaries

Excluded by design: vehicles/driving, weapons/shooting/combat, NPC dialogue/voices, money/shopping/economy, inventory screens, story campaigns, multiplayer, and heavy weather/day-night systems.
