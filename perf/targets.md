# AI Study Partner — Target Kinerja Terkalibrasi

> **Versi:** 1.0 (Dikalibrasi setelah Pengukuran Baseline Fase O0)  
> **Model:** gemini/gemini-3.5-flash-lite (http://localhost:20128/v1)  

| Metrik | Baseline Terukur (p50 / p95) | Target Kalibrasi p50 | Target Kalibrasi p95 |
|--------|------------------------------|---------------------:|---------------------:|
| **TTFT chat** (SC-01) | 1690 ms / 1911 ms | ≤ 1.200 ms | ≤ 2.200 ms |
| **Guard** (SC-04 penolakan) | 3 ms / 3 ms | ≤ 50 ms | ≤ 150 ms |
| **Chat + 1 tool tulis sampai ActionCard** (SC-02) | 1542 ms / 1883 ms | ≤ 1.800 ms | ≤ 3.500 ms |
| **Chat sampai kartu konfirmasi** (SC-03) | 1401 ms / 1885 ms | ≤ 1.500 ms | ≤ 3.000 ms |
| **Overhead aplikasi per giliran** (Mode Tiruan) | 69 ms / 73 ms | ≤ 60 ms | ≤ 150 ms |
| **Langkah model per permintaan tool tunggal** | 2–3 langkah | 1–2 langkah (OPT-L04) | ≤ 2 langkah |
| **Token masuk per giliran chat sederhana** | ~2.200 token | ≤ 1.800 token | ≤ 3.000 token |
| **Token masuk dengan snapshot halaman** (SC-05) | ~4.200 token | ≤ 1.200 token | ≤ 2.500 token |
| **Snapshot halaman default** (agent-browser style) | ~4.200 token | ≤ 450 token | ≤ 800 token |
| **API dasbor** (SC-10) | 8 ms / 9 ms | ≤ 70 ms | ≤ 150 ms |
| **Pencarian** (SC-11) | 1 ms / 1 ms | ≤ 40 ms | ≤ 80 ms |
| **Retrieval** (SC-12) | 144 ms / 145 ms | ≤ 25 ms | ≤ 50 ms |
