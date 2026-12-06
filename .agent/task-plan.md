# LTA 1 — Task Plan (Browser Release Candidate)

- [x] **[M00] Baseline Preservation & Audit**: Inspect `D:\LTA1`, verify existing scenes/scripts/materials, check Godot CLI/Python access boundaries.
- [ ] **[M01] Game Identity & Research Notes**: Record product brief, milestone map, and public web/NPC research notes (`docs/`).
- [ ] **[M02] Browser Boot, Audio & Warmup**: Add material warmup screen, user-gesture WebAudio sfx generator, and browser focus handling.
- [ ] **[M03] Title Menu & Opening Cinematic**: Build Title Menu (Start Game, Settings, Credits) and 5-shot skippable ~18s Westhaven intro.
- [ ] **[M04] Protagonist & Controls**: Add `E` (`interact`) input, `RightHandSocket` carry attach, idle polish, smooth landing, and browser pause button.
- [ ] **[M05] Living Civilian NPCs**: Add data-driven profiles, readable 8-state machine, low-frequency player awareness, and silent witness reactions (`!`).
- [ ] **[M06] Westhaven Witness Loop**: Add Luxury Prototype Case at Industrial Corner Yard entrance, pickup/drop, witness escalation, and escape recovery.
- [ ] **[M07] Police Pursuit & Wanted**: Upgrade 3 officers with flank offsets, `PURSUE_PLAYER` / LOS checks, and escape clearing while preserving F6/F7/F8.
- [ ] **[M08] Westhaven Integration**: Verify Industrial Corner case placement, updated `Route_DowntownEast` / `Patrol_South` witness visibility, and clearances.
- [ ] **[M09] Web Export Configuration & Preview**: Add `export_presets.cfg`, `assets/web/lta1_shell.html`, and `run_web_preview.ps1`. Attempt export if Godot CLI accessible; otherwise document exact blocker.
- [ ] **[M10] QA, Verification & Handover**: Run full static/geometric verification, create `docs/LTA1_BROWSER_TEST_PLAN.md`, `docs/LTA1_MANUAL_PLAY_GUIDE.md`, `.agent/verification.md`, and update `README.md`.
