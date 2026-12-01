# Tuning log — Dip Buyer v3 for btc-race-24h-20261201-1800 (dev 1440 bars)

Race: btc-race-24h-20261201-1800. Dibuka 1 Des 2026 18:00 UTC (2 Des 01:00 WIB).
Entry deadline 2 Des 2026 18:00 UTC = **3 Des 2026 01:00 WIB**.
Race window 2 Des 18:15 UTC – 3 Des 18:15 UTC = 3 Des 01:15 WIB – 4 Des 01:15 WIB.
Prize $100 / 50 places ($20 1st). 367 submissions saat deteksi (2 Des 01:29 WIB).
Kit: ~/workspace/makefun/btc-race-v3/2026-12-02/btc-race-24h-20261201-1800-kit/
Grade log: grade-v3-1800.log. Main repo main.ts TIDAK diubah.

## Entry fee — race ini GRATIS
API: entryFeeUsd null, entryFeesUsd "0.00". competition.yaml tidak memuat
entry_fee (beda dengan race 0201 yang $0.50). Tidak butuh izin biaya dari Wowo.

## Guardrails (competition.yaml race INI, bukan bawaan race lain)
min_trades: 1, max_drawdown: 0.25. Dev gate: net PnL > $0.

## Window profile (dev, 1 Des 18:00 UTC – 2 Des 18:00 UTC)
1440 bars, 0 gaps, 43.133 pool-state samples. (Profil harga belum dihitung —
grade saja yang dicatat di sini.)

## Re-grade Dip Buyer v3 (repo lokal, worktree@012284a77091)
- net PnL **+$3,829892 USDC** (return +0,38%)
- 5 trades, win rate 0,50, max drawdown 1,15% (0,0115), exposure 0,132
- fees $1,53; pada 2x fees net PnL +$2,30
- guardrails met (trades ok, drawdown ok)
- L1 regrade reproduced byte for byte
- result_sha256 c7375c1e82833c34de8cebf62854789d7c6651b2cfd96bd99317374f2ebb3613
- action_log_sha256 b22a22ccdfa8851a414c17a7b556ac13c040d0010954411205eee45a5e77d80d

DEV GATE LULUS (> $0). Bandingkan: v3 di window 11 Nov +$18,07 (8 trade);
di window 0201 -$17,82 (gagal); di window baru ini +$3,83 — lolos tipis,
bukan lotere sekuat window 11 Nov. Live window yang menentukan hadiah.

## ⚠️ BLOKER TRANSCRIP — bundle v3 TIDAK siap untuk race ini
Bundle v3 terbaru (transcripts-v1-24h-final.tar.gz, 30 Nov 11:39) berisi sesi
2026-11-30T11:23Z — SEBELUM race ini dibuka (1 Des 18:00 UTC).
Check thinking_in_window: semua timestamp transkrip harus di antara pembukaan
race dan waktu receipt entry. Bundle lama akan DITOLAK.
Yang dibutuhkan sebelum submit: sesi authoring FRESH di dalam window race ini
(pola yang sama seperti config X di race 0201 dan v1 di race 4h-1000 — keduanya
dibangun/dituning di dalam window racenya masing-masing), lalu bundle ulang
dan `makefun check` sebelum submit. Main agent yang buat repo GitHub BARU
(wajib dibuat setelah race buka), push, verifikasi byte-identical, submit
--title "Dip Buyer v3".
