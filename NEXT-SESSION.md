# SESI 3 - Shaolin Cup (best-soccer-game-20261207-1600)

Brief sesi ini: lanjutkan proyek dari repo `/tmp/shaolin-soccer` (kalau /tmp terhapus, launcher
meng-clone `https://github.com/unaykuhy/shaolin-soccer` dulu). JANGAN submit tanpa perintah
eksplisit user. JANGAN jalankan `makefun record` (bounty ini bukan strict-transcripts).

## Keadaan per akhir Sesi 2 (8 Des 2026, commit 9db9146 + commit dokumen ini)
- Game 3D WebGL LENGKAP di `game/` (Three.js 0.180.0 vendored di `game/vendor/`):
  - `game/index.html` + `game/src/{main,match,hud,input,config,random,teams,characters,stadium,ball,officials,ai,textures}.js`
  - Stadion candi 4 tribun penonton, VIP/komentator/bangku di tribun utama, floodlight, LED board,
    papan skor besar, gawang + jaring, wasit di lapangan + 2 hakim garis.
  - 11v11 Iron Palm FC (1-11, kiper 1) vs Black Lotus FC (12-22, kiper 12), nomor di dada + punggung.
  - Karakter prosedural lathe (TANPA CapsuleGeometry): torso meruncing, paha > betis, lengan atas >
    lengan bawah, tangan berjari, sepatu, wajah (mata/hidung/mulut/alis), rambut, lipatan kain.
  - Match state machine: kickoff, play, gol, restart (throw-in/korner/goal kick), half time (tukar
    sisi), full time; jam 90 menit game (2 x 150 detik nyata), skor, possession, shots, passes.
  - Kontrol: WASD/panah, Shift sprint (+stamina), Spasi/E pass, mouse aim, tahan klik kiri = tembak
    (charge), Q ganti pemain, P pause. Wasit bisa kartu kuning, hakim garis angkat bendera.
  - HUD broadcast: scoreboard + jam, possession bar, kartu pemain, ticker, banner GOAL, overlay
    title/pause/half time/full time.
- `screenshots/`: 4 JPEG asli 1280x720 (cover = aksi, gol, kickoff, full time), semuanya < 256 KiB.
- `main.ts` + `vendor/makefun-game.ts` (tidak diubah) menghasilkan dossier; dijalankan 2x
  byte-identik (914.088 byte dossier, game 841 KB, 20 entri).
- Ensure + cron auto-start sudah dipasang: `~/workspace/tools/ensure-shaolin-soccer.sh`,
  launcher `~/workspace/tools/shaolin-sesi-3-launch-subq.sh`, cron
  `~/workspace/cron.d/runonce/shaolin-soccer-sesi-3__runonce@2026-12-08T03:45:00.md` dan
  `~/workspace/cron.d/minutely/shaolin-soccer-ensure__interval@6h.md`.

## Verifikasi cepat
```bash
cd /tmp/shaolin-soccer
node serve.ts &                      # lalu buka http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts && ls -la out
# screenshot ulang (butuh Playwright dari workspace lain):
#   NODE_PATH=/home/hatch/workspace/token-radar-01-fresh/node_modules node <script-shots.cjs>
#   halaman mendukung ?shot=kickoff|action|goal|fulltime (render deterministik, window.__shotReady)
```
- Playtest headless di mesin ini lambat (SwiftShader ~2 detik/frame) - itu lingkungan, bukan game.
  Uji logika lewat `window.__shaolin.match` (movement/pass/shot/goal/restart/full match sudah lulus).
- Batas: `game/` <= 993 entri & <= 48 MiB; index.html <= 1 MiB; screenshot <= 256 KiB,
  panjang <= 1280 & pendek >= 480; dossier <= 1.5 MiB.

## Sisa pekerjaan (opsional, untuk kualitas)
1. Playtest nyata di browser ber-GPU bila tersedia; cek feel pass/shot/stamina dan sesuaikan
   `PHYSICS`/`AI` bila perlu. Frekuensi gol simulasi AI masih rendah (0-1 per 90 menit).
2. Polish yang layak: animasi tackling/stumble, variasi hairstyle lebih banyak, crowd wave saat gol
   (bodies/heads InstancedMesh dinaikkan saat `cheer`), suara WebAudio (peluit/tepuk) bila mau.
3. Regenerasi screenshot setelah perubahan visual apa pun, lalu ulangi cek dossier 2x byte-identik.

## Bundle/submit (HANYA atas perintah user)
```bash
makefun bundle --harness claude-code --model subq-savant-1.4 --provider subq --effort max \
  --claude-dir ~/.claude-subq   # verifikasi nama harness dari kit saat itu
```
`handed_over_places: none`, `entry_fee: null`. Maks 10 submit/hari, 20 total.
