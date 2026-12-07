// Tipe dan galat netral untuk pembacaan foto daftar nilai. Tidak ada yang khusus penyedia di sini;
// penyedia saat ini ada di qwen.ts (via 9Router OpenAI-compatible API). Menukar penyedia = menulis modul sejenis qwen.ts
// yang menghasilkan VisionResult.

export type VisionRow = {
  name: string;               // nama siswa persis seperti terbaca
  scoreText: string;          // nilai persis seperti terbaca ("" bila kosong)
  legible: boolean;           // false bila ada karakter yang ditandai tidak terbaca ("?")
  note: string | null;
  tp: string | null;          // tujuan pembelajaran pada baris itu, bila ada
};
export type VisionResult = {
  rows: VisionRow[];
  scoreColumns: number;       // jumlah kolom nilai di foto (1 bila tidak diketahui)
  tujuanPembelajaran: string | null; // TP yang paling sering terbaca di foto, bila ada
};

export type VisionErrorCode =
  | 'config' | 'auth' | 'access' | 'rate_limit' | 'quota' | 'unavailable' | 'bad_request'
  | 'blocked' | 'no_result' | 'invalid' | 'truncated' | 'timeout' | 'network' | 'model_missing' | 'vision_unsupported';

export class VisionError extends Error {
  code: VisionErrorCode;
  constructor(code: VisionErrorCode, message: string) { super(message); this.code = code; this.name = 'VisionError'; }
}

/** Pesan untuk pengguna (bahasa Indonesia); rincian teknis dan kunci tidak ikut ditampilkan. */
export function visionUserMessage(e: unknown): string {
  if (!(e instanceof VisionError)) return 'Foto gagal diproses. Coba lagi.';
  switch (e.code) {
    case 'config': return e.message; // pesan konfigurasi disusun sendiri dan tidak memuat kunci
    case 'auth': return 'API Key 9Router tidak valid atau belum diisi. Periksa NINE_ROUTER_API_KEY di .env.local.';
    case 'access': return '9Router menolak akses ke model ini. Periksa izin API Key dan paket provider Anda.';
    case 'rate_limit': return 'Batas permintaan 9Router tercapai. Tunggu sebentar lalu coba lagi.';
    case 'quota': return 'Kuota 9Router atau provider habis. Periksa saldo/kuota di dasbor 9Router.';
    case 'unavailable': return 'Layanan 9Router gagal memproses permintaan. Coba lagi.';
    case 'bad_request': return '9Router menolak permintaan. Periksa foto dan konfigurasi model.';
    case 'blocked': return 'Foto ditolak pemeriksaan keamanan konten oleh model AI. Coba foto lain.';
    case 'truncated': return 'Hasil terpotong karena daftar terlalu panjang. Foto sebagian daftar saja (mis. 20 siswa per foto).';
    case 'timeout': return 'Pembacaan foto melewati batas 5 menit. Coba foto yang lebih kecil lalu coba lagi.';
    case 'network': return 'Tidak dapat menghubungi 9Router. Pastikan 9Router aktif dan NINE_ROUTER_BASE_URL benar.';
    case 'model_missing': return 'Model OCR tidak ditemukan di 9Router. Periksa NINE_ROUTER_OCR_MODEL di .env.local.';
    case 'vision_unsupported': return 'Model yang dipilih tidak mendukung input gambar. Gunakan model vision (mis. if/gemini-2.5-flash atau qwen-vl).';
    case 'no_result': case 'invalid': return 'Foto tidak dapat dibaca sebagai daftar nilai. Coba foto yang lebih jelas dan lurus.';
  }
}
