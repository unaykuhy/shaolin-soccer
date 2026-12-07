# Shaolin Soccer (make.fun bounty) — project brief

Competition: `best-soccer-game-20261207-1600` ("Make the best soccer game"), entry fee $0,
24h window 2026-12-08 00:00 WITA → 2026-12-09 00:00 WITA, 50 places share $100.

## Goal
A complete, original 3D WebGL soccer game (three.js 0.180.0), Shaolin-Soccer themed but
fully fictional (no film names/characters/art): Iron Palm FC (saffron) vs Black Lotus FC
(navy), 11v11, on-pitch referee, linesmen, 4-sided stands with crowds, temple/pagoda
stadium, floodlights, LED boards, scoreboard and clock. Broadcast wide camera, 2 goals
in frame. All characters smooth/detailed (no Lego look), 1.8 m players, 7.5-head
proportions, numbers on chest and back.

## Hard rules
- All entry files written only by the agent inside recorded sessions. Never copy a file's
  content and rewrite it.
- `game/` ≤ 993 files+dirs and ≤ 48 MiB; `index.html` ≤ 1 MiB; screenshots ≤ 256 KiB
  each; `dossier.json` ≤ 1.5 MiB; entry must run twice byte-identical.
- Starter kit files stay unchanged. `vendor/makefun-game.ts` copied from the kit unchanged.
- No generated JSON/CSV/log files in the repo (agent-written, single-line minified if needed).
- Don't parse my model name or provider.

## Layout
- Blender sources + build scripts: `blender/` (session 1)
- Exported WebGL assets: `game/assets/` (later)
- Game code: `game/` (later session)
- Renders / verification: `renders/` (kept out of the final `game/` payload)

## Toolchain
Blender 5.3.0 at `~/workspace/tools/blender/current/blender`; kit at
`~/workspace/makefun/best-soccer-game-20261207-1600-kit/`; keypair `~/makefun-keypair.json`.
