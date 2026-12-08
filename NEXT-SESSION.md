# SESI 4 - Shaolin Cup (best-soccer-game-20261207-1600)

Ringkasan kerja Sesi 4 (8 Des 2026), commit `4815951` di `master`
(`unaykuhy/shaolin-soccer`). Bounty tutup Rabu, 9 Des 2026 00:00 WITA. JANGAN submit tanpa
perintah eksplisit user; JANGAN jalankan `makefun record` untuk bounty ini.

## Yang diperbaiki
- **Kamera** (`game/src/main.js`): kamera broadcast diturunkan dari y 40/z 76 ke y 18/z 66,
  FOV 54, target sedikit ke bawah. Kickoff dan full time tetap menampilkan KEDUA gawang.
  - Hero cover (`?shot=action`) memakai sudut dekat (y 6.5/z 17) supaya wajah, kit, dan nomor
    pemain terbaca, dengan gawang penyerangan di latar.
  - Gol (`match.state === 'goal'`) sekarang kamera selebrasi dekat yang mengikuti `match.scorer`;
    scorer dan rekan-rekannya ditempatkan di depan gawang untuk staging screenshot.
- **Detail Shaolin** (`game/src/stadium.js`):
  - Pagoda besar 6 tingkat di belakang tribun utama (skala 1.75 dan 1.35) plus satu pagoda
    samping (0.85): atap jade, badan merah, balkon, jendela krem, ujung atap melengkung,
    lampu gantung, spire emas.
  - Deretan lampion merah menyala dengan tali, cap emas, dan tassel di keempat tribun.
  - Fasia merah di bawah atap tribun.
- **HUD** (`game/index.html`): banner GOAL diperkecil dan dinaikkan supaya tidak menutupi
  pemain/gawang. Semua elemen UI tetap terisi (skor, jam, tim, possession, menu, overlay).

## Screenshot
Empat JPEG 1280x720 di `screenshots/`, semuanya < 256 KiB:
`1-cover.jpg` (aksi dekat), `2-goal.jpg` (selebrasi), `3-kickoff.jpg` (broadcast, 2 gawang),
`4-fulltime.jpg` (overlay full time, 2 gawang).
Salinan cadangan yang tahan restart: `~/workspace/shaolin_sesi4_1-cover.jpg` dst.

## Verifikasi Sesi 4
- `MAKEFUN_OUTPUT_DIR=out1 node main.ts` dua kali: dossier byte-identik
  (`sha256 29cb69eb...f441a738`, 1.196.409 byte).
- `game/` 872 KB, 19 entri; `game/index.html` 13.229 byte; tidak ada file > batas.
- Playtest singkat di Chromium/SwiftShader: 0 console error.
- `vendor/makefun-game.ts` tidak diubah.

## Sisa pekerjaan / catatan
- Secara fisika, 22 pemain 1.8 m tidak bisa tampil besar sekaligus dengan kedua gawang dalam
  satu frame broadcast. Untuk screenshot, cover dan gol sengaja memakai sudut dekat; kickoff
  dan full time memakai sudut lebar dengan kedua gawang. Kalau user ingin pemain lebih besar
  lagi di shot lebar, opsinya adalah menaikkan skala visual pemain (melanggar skala 1.8 m)
  atau menambah inset kamera taktis.
- Playtest GPU nyata masih disarankan untuk feel pass/shot/stamina.

## Bundle (HANYA atas perintah user)
```bash
makefun bundle --harness claude-code --model subq-savant-1.4 --provider subq --effort max \
  --claude-dir ~/.claude-subq
```
`handed_over_places: none`, `entry_fee: null`. Maks 10 submit/hari, 20 total.
