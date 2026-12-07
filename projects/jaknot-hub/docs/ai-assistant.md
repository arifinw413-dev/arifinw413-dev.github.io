# AI Assistant (Analis Bisnis lokal)

Asisten berbahasa Indonesia yang berjalan **di komputer Anda** lewat Ollama. Ia hanya membaca data katalog; ia tidak mengubah apa pun.

## Menjalankan
1. Pasang Ollama (https://ollama.com) lalu pasang model sekali: `ollama pull qwen3.5:4b`
2. Pastikan Ollama berjalan (aplikasinya terbuka, atau `ollama serve`). JAKNOT HUB tidak menjalankannya otomatis.
3. Backend: `cd server && npm run dev`. Frontend: `npm run dev`.
4. Buka menu **AI Assistant** (`/ai-assistant`). Kartu "Model lokal" menunjukkan status; klik "Cek ulang" setelah memperbaikinya.

## Variabel lingkungan (opsional, semua punya nilai bawaan) di `server/.env`
    OLLAMA_BASE_URL=http://127.0.0.1:11434
    OLLAMA_MODEL=qwen3.5:4b
    OLLAMA_TIMEOUT_MS=120000     # tanpa GPU jawaban bisa 30-90 detik
    OLLAMA_NUM_CTX=4096          # konteks kecil sengaja, untuk RAM 8 GB
    OLLAMA_MAX_TOKENS=700
    AI_MAX_MESSAGE_CHARS=2000
Jika `ollama pull qwen3.5:4b` gagal karena nama model tidak ada, ganti `OLLAMA_MODEL` dengan model yang terpasang (`ollama list`).

## Endpoint baru
- `GET /api/ai/health`: status Ollama dan model. Selalu 200 (tidak pernah membuat server error).
- `POST /api/ai/chat` `{ "message": "...", "history": [{ "role": "user|assistant", "content": "..." }] }` (history opsional, maks 4 giliran terakhir dipakai).
Kode error: `VALIDATION_ERROR` 400, `AI_BUSY` 429, `OLLAMA_UNAVAILABLE` 503, `MODEL_NOT_INSTALLED` 503, `OLLAMA_TIMEOUT` 504, `OLLAMA_BAD_RESPONSE` / `OLLAMA_ERROR` 502.

## Apa yang dibaca AI
Ringkasan angka dari database (jumlah produk, stok tersedia/habis, kategori teratas, harga modal termurah/termahal), pengaturan harga Anda, dan paling banyak 8 produk contoh dengan 8 kolom ringkas. Tidak ada deskripsi, URL gambar, URL supplier, atau seluruh katalog. Jika database kosong, AI diberi tahu bahwa tidak ada data produk.

## Batasan
- Tidak ada data penjualan, pesanan, omzet, atau profit; API Shopee/TikTok tidak terhubung.
- Satu pertanyaan diproses pada satu waktu. Tidak ada streaming.
- Model 4B bisa keliru; jawabannya saran, bukan fakta. Nama produk dari supplier diperlakukan sebagai data, bukan instruksi.
