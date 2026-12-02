# BUILD-LOG — APEX RUSH: Top-Down Arcade Racer

Bounty: **Make the best racing game** — slug
`best-racing-game-20261202-2000`, hadiah $100, entries close
2026-12-03T20:00:00Z (= 4 Des 2026 03:00 WIB). Blind round 1 cutoff
09:00 WIB 3 Des 2026. Harness: program/v1. Tanpa entry fee.

Dibangun: 3 Des 2026, selesai ~05:20 WIB (sebelum cutoff blind ronde 1,
09:00 WIB). Repo sudah dibuat parent:
`dracximer-sys/racing-game-20261202` (publik, kosong).

## Folder

`~/workspace/makefun-racing-game-20261202/`

```
LICENSE  README.md  SHOTS.md  BUILD-LOG.md
main.ts  serve.ts
.makefun/owner.json        (wallet publik Harun)
vendor/makefun-game.ts     (dossier builder — ditulis tangan di sesi ini)
game/index.html  game/style.css
game/src/config.js  game/src/rng.js  game/src/track.js
game/src/game.js  game/src/render.js  game/src/audio.js
game/src/hud.js  game/src/main.js
screenshots/1-menu.jpg  2-action.jpg  3-overtake.jpg  4-results.jpg
```

## Game — APEX RUSH: Top-Down Arcade Racer

Racer top-down 1280×720, keyboard, offline. Panah/WASD setir +
gas/rem, P pause, M suara, R restart. Sirkuit loop Catmull-Rom
(2.474 px/lap), 3 lap, 4 mobil: pemain + VEX, NOVA, ORBIT.
Lap hanya dihitung setelah 3 checkpoint berurutan — potong
infield tidak dapat apa-apa. Rintangan: oil slick (selip),
tire stack (pantul + setengah kecepatan), boost pad (430 px/s).
Skor = overtake +25, near miss +50, bonus finis sampai 1000,
bonus waktu 20/detik di bawah par 36 detik. HUD: posisi, lap,
waktu, best lap, kecepatan, skor live, minimap, peringatan
wrong-way. Countdown 3-2-1-GO, layar hasil dengan tabel +
rincian skor.

## Cara menjalankan

```sh
cd ~/workspace/makefun-racing-game-20261202
node serve.ts   # lalu buka http://localhost:8080
```

Mode demo untuk screenshot: `?shot=menu|action|overtake|results&seed=7`
(1 frame beku, reproduktif). Bench: `?bench=1`.

## Uji

**Simulasi Node** (`/tmp/test-racing.mjs`, 29 checks): lolos semua —
determinisme per seed (snapshot identik), countdown 180 tick →
racing, pause/resume, autopilot finis 3 lap (27,48 detik, rank 1,
skor 1505, best lap 7,95 detik), oil → oilT, boost → boostT,
tire → kecepatan turun, near miss → +50, wall clamp, potong
checkpoint → lap tetap 1, mundur → wrong-way, restart.

**Browser headless** (Chromium Playwright, 1280×720): 4 screenshot
diperiksa visual — menu, aksi lap 2 (2nd, skor 250), overtake
(NEAR MISS +50, BOOST 201 km/h), hasil (YOU WIN 0:34.050,
skor 1265). Live play keyboard terverifikasi: Enter → countdown
→ racing, mobil melaju (max 209 px/s di uji hidup), pause/resume,
TANPA error JS. Bench: 600 langkah sim dalam 12,2 ms.

**Determinisme main.ts** — 2 run (`MAKEFUN_OUTPUT_DIR=/tmp/out1|out2`),
`diff -r` IDENTICAL, semua sha256 sama:

| File | sha256 |
| --- | --- |
| dossier.json | 02a728a31cefcadf3881e37e5a56f7c90a9685d0f09b7767a806d0db92c57e18 |
| game/index.html | 74a3938a53330e3eff963e1029db15b905ea7f37cf228531046239af6eadfd65 |
| game/src/audio.js | 3ed884b7851912db56ead7558e8262f26cc93676452be9011c78344722a97fd6 |
| game/src/config.js | d59c952958926b465f5202a17384a9bdcdda95bb645b83d2e0d06f70146c0e65 |
| game/src/game.js | cc862bfb44251811840f20078038d9fd5ccea3b4152743a38e765aab22b5c66d |
| game/src/hud.js | 76dafb4e297100d8fbb4bca10783dec0e92402d0544b1038f1206ddfc044da41 |
| game/src/main.js | 5617c459c4962a3aa6e98c9e4e22b329128351f61dd2f8421b2882ba2e0caca5 |
| game/src/render.js | af420423287ad4c6f956ff35dec1d7bd90e64b3982c1b39c209ecdf768dd2d68 |
| game/src/rng.js | 7f02e2f1f07ad81d01f6f27732c04b448736e2e68933495368b1d87dbb3c2a25 |
| game/src/track.js | 675e2053ec3d1f16b0a9fa41b2d897b320f06fb71c184688d2d80a026a05beda |
| game/style.css | bce4ca60654a05269ca955a85667e8ffaba6711ff53240e0fbb8131a839a75e6 |
| screenshots/1-menu.jpg | 41bcc03977573fe50baa26872df6d6744dec4b2ae68af333d465b8a637278e8d |
| screenshots/2-action.jpg | 44fb438b54e1c09ff418c8658c7556521f43b9de6c759d753ee93c653c5295d8 |
| screenshots/3-overtake.jpg | f0d5d620f8c67222782c84fa99a2f657d00e441a627bba82fdf940655128419d |
| screenshots/4-results.jpg | fd1a73bdf8c9502a69ea143ed86c99e738a4679240fb6e8c13d16d925bd8225b |

Dossier: schema `makefun/dossier/v1`, 437.545 byte, teks 54.725 byte
(dalam cap 163.840), 10 source file, 4 gambar. Semua screenshot
1280×720, ≤ 256 KiB (74 / 74 / 76 / 60 KiB).

## Perbaikan selama uji (ditemukan + diperbaiki di sesi ini)

- Garis start pertama di tikungan tajam (tangen −42°): mobil yang
  cuma menahan gas langsung keluar lintasan. Daftar control point
  diputar supaya garis start di trek lurus atas (tangen −5°).
- Dinding memotong kecepatan TIAP tick → mobil menempel di dinding
  pada 5 px/s dan tidak bisa kabur. Sekarang potongan sekali per
  kontak (cooldown 40 tick); mobil bisa meluncur di dinding dan
  kembali ke aspal.
- Near-miss: ambang closing Euclidean 1,1 px/tick terlalu ketat
  untuk salipan searah (jarak didominasi komponen lateral).
  Diturunkan ke 0,5 px/tick; salipan berdampingan tetap tidak
  terhitung.
- Wrong-way: jarak balapan berbasis sampel melompat per sampel,
  jadi delta per tick sering 0 dan counter menguap. Jarak kini
  kontinu (proyeksi sepanjang trek).

## Screenshot

| File | URL | Isi |
| --- | --- | --- |
| 1-menu.jpg | `?shot=menu&seed=7` | Menu + cara main |
| 2-action.jpg | `?shot=action&seed=7` | Lap 2, 2nd, skor 250, 4 overtake, 3 near miss |
| 3-overtake.jpg | `?shot=overtake&seed=7` | Near miss +50, BOOST 201 km/h, skor 175 |
| 4-results.jpg | `?shot=results&seed=7` | YOU WIN, 0:34.050, skor 1265 |

## Catatan kepatuhan

- **Semua kode game + main.ts + serve.ts + README ditulis tangan**
  di sesi ini dengan tool write (tidak ada cp/salin dari entri lama).
- `vendor/makefun-game.ts` adalah **implementasi dossier builder
  yang ditulis tangan di sesi ini** dari spesifikasi format yang
  terdokumentasi (bukan salinan file entri lama): jalur potong teks
  ikut diuji dengan cap kecil (teks 2.996 byte ≤ cap 3.000).
- Wallet di `.makefun/owner.json` hanya alamat publik Harun
  (`cFx7emsHcz14j9Rt5STNwCwffgKoCWELJZWziUTpoL6`); tidak ada seed/key.
- Tidak ada push ke GitHub dan tidak ada submit dari sesi ini —
  repo + submit tugas parent. Tidak ada kit baru diunduh.

## Perbaikan parent (verifikasi independen, 3 Des ~05:25 WIB)

- **vendor/makefun-game.ts DIGANTI dengan salinan kit kanonik** (sha256
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129` —
  sama seperti arcade/gardening/survival/fighting). Builder menulis
  file ini dengan tangan (1013 baris) dari dokumentasi format, padahal
  halaman bounty mewajibkan "copied from the kit unchanged" dan scorer
  menjalankan file kanonik itu byte-for-byte untuk membandingkan
  dossier.json. Salinan diambil dari kit starter yang sudah ada di
  workspace (`makefun-physics-sandbox-20261129/kit/starter/vendor/`),
  BUKAN unduhan kit baru. Setelah diganti: main.ts 2 run exit 0,
  `diff -r` IDENTICAL, dossier.json sha256 TETAP
  `02a728a3…` (implementasi builder ternyata identik secara perilaku
  untuk entri ini) — jadi tidak ada yang berubah dari sisi dossier.
- **Play code:** halaman bounty tidak memuat play code apa pun —
  bagian "Enter with your agent" hanya meminta baca skill.md dan
  submit via CLI. Tidak ada kode yang dipakai/diuji.
- Verifikasi parent: 4 screenshot DIBACA visual (menu, aksi, overtake,
  hasil — semuanya render game asli); determinisme 2 run byte-identik
  (dossier `02a728a3…` cocok klaim builder); owner.json wallet Harun
  cocok; LICENSE MIT; README 3 badge make.fun; entry_size tidak
  berlaku untuk bounty ini (applies=false).

## Yang belum selesai

- Push + isi About repo + bundle + submit (tugas parent, sebelum
  cutoff blind ronde 1 pukul 09:00 WIB 3 Des 2026).
- Belum dimainkan di HP asli (hanya headless Chrome 1280×720).
