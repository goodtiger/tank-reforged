Original prompt: 坦克的移动有问题，你检查一下

Notes:
- 2026-05-30: Investigating repeated stuck movement in Tank Reforged.
- Current suspicion: movement may be blocked by spawn/base collision geometry or keyboard hold behavior, not the old Direction.UP truthiness bug.
- Added a small `window.render_game_to_text` hook in `GameScene` to verify player/base coordinates during automated movement tests.
- Automated hold-key check showed P1 moves left/up, but the tank body was 16px while the visible tank was 32px. Adjusted body sizing to compensate for sprite scale so collision matches visuals.
