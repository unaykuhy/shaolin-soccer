# SESI 5 - Shaolin Cup (best-soccer-game-20261207-1600)

Bounty tutup Rabu, 9 Des 2026 00:00 WITA. JANGAN submit tanpa perintah user.

- `game/src/stadium.js`: `buildBowl` = satu mangkuk oval menyambung: kursi gradasi merah-oranye -> kuning,
  fasad bilah kuning emas, kanopi sisi jauh + ujung (sisi dekat dibuka agar kamera broadcast bersih),
  ring lampion Shaolin, pagoda tetap. Kamera/gameplay/HUD tidak diubah.
- 4 screenshot baru di `screenshots/` (< 256 KiB); cadangan `~/workspace/shaolin_sesi5_*.jpg`.
- Verifikasi: `node main.ts` 2x -> dossier byte-identik, `game/` 872 KB 19 entri, playtest 0 error.
- Sisa: playtest GPU nyata / polish opsional. Tidak ada blocker.
- Bundle (hanya bila user minta): `makefun bundle --harness claude-code --model subq-savant-1.4 --provider subq --effort max --claude-dir ~/.claude-subq`
