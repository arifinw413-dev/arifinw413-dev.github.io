'use client';

import Link from 'next/link';

export type RaporSubjectRow = {
  no: number;
  nama: string;
  nilaiAkhir: number | null;
  capaian: string;
};

export type RaporCocoRow = {
  no: number;
  kegiatan: string;
  predikat: string;
  keterangan: string;
};

export type RaporExtraRow = {
  no: number;
  nama: string;
  predikat: string;
  keterangan: string;
};

export type RaporData = {
  backHref: string;
  namaSiswa: string;
  nisn: string;
  kelas: string;
  fase: string;
  semesterLabel: string;
  semesterNumber: number;
  tahunPelajaran: string;
  sekolah: string;
  alamat: string;
  utama: RaporSubjectRow[];
  mulok: RaporSubjectRow[];
  kokurikuler: RaporCocoRow[];
  ekstrakurikuler: RaporExtraRow[];
  kehadiran: { sakit: number; izin: number; alpa: number };
  saranGuru: string;
  keputusan: string | null;
  kotaTanggal: string;
  waliKelasNama: string;
  waliKelasNip: string;
  kepalaSekolahNama: string;
  kepalaSekolahNip: string;
};

export default function RaporPrintView({ data }: { data: RaporData }) {
  return (
    <div className="min-h-screen pb-12 print:pb-0">
      {/* Toolbar (sembunyi saat print) */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={data.backHref}
            className="flex min-h-10 items-center justify-center rounded-xl border border-stone-300 px-3 text-sm font-medium hover:bg-stone-50"
          >
            ‹ Kembali
          </Link>
          <span className="truncate text-sm font-semibold text-stone-800">
            Pratinjau Rapor: {data.namaSiswa}
          </span>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-10 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Cetak / Simpan PDF
        </button>
      </div>

      {/* Lembar Rapor A4 */}
      <article className="rapor-sheet mx-auto my-6 max-w-[210mm] rounded-lg border border-stone-200 bg-white p-8 font-serif text-[11pt] leading-snug text-black shadow-sm print:my-0 print:rounded-none">
        <h1 className="mb-4 text-center text-[13pt] font-bold tracking-wide uppercase">
          LAPORAN HASIL BELAJAR (RAPOR)
        </h1>

        {/* Identitas Peserta Didik */}
        <table className="mb-4 w-full border-collapse text-[10.5pt]">
          <tbody>
            <tr>
              <td className="w-[18%] py-0.5 align-top">Nama Peserta Didik</td>
              <td className="w-[2%] py-0.5 align-top">:</td>
              <td className="w-[36%] py-0.5 align-top font-semibold">{data.namaSiswa}</td>
              <td className="w-[15%] py-0.5 align-top">Kelas</td>
              <td className="w-[2%] py-0.5 align-top">:</td>
              <td className="w-[27%] py-0.5 align-top">{data.kelas}</td>
            </tr>
            <tr>
              <td className="py-0.5 align-top">NISN</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5 align-top">{data.nisn || '-'}</td>
              <td className="py-0.5 align-top">Fase</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5 align-top">{data.fase || '-'}</td>
            </tr>
            <tr>
              <td className="py-0.5 align-top">Sekolah</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5 align-top">{data.sekolah}</td>
              <td className="py-0.5 align-top">Semester</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5 align-top">{data.semesterLabel}</td>
            </tr>
            <tr>
              <td className="py-0.5 align-top">Alamat</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5 align-top">{data.alamat || '-'}</td>
              <td className="py-0.5 align-top">Tahun Pelajaran</td>
              <td className="py-0.5 align-top">:</td>
              <td className="py-0.5 align-top">{data.tahunPelajaran}</td>
            </tr>
          </tbody>
        </table>

        {/* Tabel Muatan Pelajaran Utama */}
        <table className="mb-4 w-full border-collapse border border-black text-[10pt]">
          <thead>
            <tr className="bg-stone-100 print:bg-stone-100">
              <th className="w-[6%] border border-black px-2 py-1.5 text-center font-bold">No</th>
              <th className="w-[28%] border border-black px-2 py-1.5 text-center font-bold">Muatan Pelajaran</th>
              <th className="w-[11%] border border-black px-2 py-1.5 text-center font-bold">Nilai Akhir</th>
              <th className="w-[55%] border border-black px-2 py-1.5 text-center font-bold">Capaian Kompetensi</th>
            </tr>
          </thead>
          <tbody>
            {data.utama.map((row) => (
              <tr key={row.no} className="break-inside-avoid">
                <td className="border border-black px-2 py-1.5 text-center align-top">{row.no}</td>
                <td className="border border-black px-2 py-1.5 align-top">{row.nama}</td>
                <td className="border border-black px-2 py-1.5 text-center align-middle font-semibold">
                  {row.nilaiAkhir ?? '-'}
                </td>
                <td className="border border-black px-2 py-1.5 text-justify align-top text-[9.5pt]">
                  {row.capaian || '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Muatan Lokal */}
        {data.mulok.length > 0 && (
          <div className="mb-4 break-inside-avoid">
            <h2 className="mb-1 text-[10.5pt] font-bold uppercase">MUATAN LOKAL</h2>
            <table className="w-full border-collapse border border-black text-[10pt]">
              <thead>
                <tr className="bg-stone-100 print:bg-stone-100">
                  <th className="w-[6%] border border-black px-2 py-1.5 text-center font-bold">No</th>
                  <th className="w-[28%] border border-black px-2 py-1.5 text-center font-bold">Muatan Pelajaran</th>
                  <th className="w-[11%] border border-black px-2 py-1.5 text-center font-bold">Nilai Akhir</th>
                  <th className="w-[55%] border border-black px-2 py-1.5 text-center font-bold">Capaian Kompetensi</th>
                </tr>
              </thead>
              <tbody>
                {data.mulok.map((row) => (
                  <tr key={row.no} className="break-inside-avoid">
                    <td className="border border-black px-2 py-1.5 text-center align-top">{row.no}</td>
                    <td className="border border-black px-2 py-1.5 align-top">{row.nama}</td>
                    <td className="border border-black px-2 py-1.5 text-center align-middle font-semibold">
                      {row.nilaiAkhir ?? '-'}
                    </td>
                    <td className="border border-black px-2 py-1.5 text-justify align-top text-[9.5pt]">
                      {row.capaian || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Kokurikuler */}
        <table className="mb-4 w-full border-collapse border border-black text-[10pt] break-inside-avoid">
          <thead>
            <tr className="bg-stone-100 print:bg-stone-100">
              <th className="w-[6%] border border-black px-2 py-1.5 text-center font-bold">No</th>
              <th className="w-[28%] border border-black px-2 py-1.5 text-center font-bold">Kokurikuler</th>
              <th className="w-[66%] border border-black px-2 py-1.5 text-center font-bold">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {data.kokurikuler.map((row) => (
              <tr key={row.no}>
                <td className="border border-black px-2 py-1.5 text-center align-top">{row.no}</td>
                <td className="border border-black px-2 py-1.5 align-top">{row.kegiatan}</td>
                <td className="border border-black px-2 py-1.5 text-justify align-top text-[9.5pt]">
                  {row.keterangan || '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Ekstrakurikuler */}
        <table className="mb-4 w-full border-collapse border border-black text-[10pt] break-inside-avoid">
          <thead>
            <tr className="bg-stone-100 print:bg-stone-100">
              <th className="w-[6%] border border-black px-2 py-1.5 text-center font-bold">No</th>
              <th className="w-[28%] border border-black px-2 py-1.5 text-center font-bold">Ekstrakurikuler</th>
              <th className="w-[16%] border border-black px-2 py-1.5 text-center font-bold">Predikat</th>
              <th className="w-[50%] border border-black px-2 py-1.5 text-center font-bold">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {data.ekstrakurikuler.length > 0 ? (
              data.ekstrakurikuler.map((row) => (
                <tr key={row.no}>
                  <td className="border border-black px-2 py-1.5 text-center align-top">{row.no}</td>
                  <td className="border border-black px-2 py-1.5 align-top">{row.nama}</td>
                  <td className="border border-black px-2 py-1.5 text-center align-top">{row.predikat || '-'}</td>
                  <td className="border border-black px-2 py-1.5 align-top text-[9.5pt]">{row.keterangan || '-'}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="border border-black px-2 py-1.5 text-center">1</td>
                <td className="border border-black px-2 py-1.5">-</td>
                <td className="border border-black px-2 py-1.5 text-center">-</td>
                <td className="border border-black px-2 py-1.5">-</td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Ketidakhadiran & Saran / Keputusan */}
        <div className="mb-6 grid grid-cols-12 gap-4 text-[10pt] break-inside-avoid">
          <div className="col-span-5">
            <table className="w-full border-collapse border border-black">
              <thead>
                <tr className="bg-stone-100 print:bg-stone-100">
                  <th colSpan={3} className="border border-black px-2 py-1 text-center font-bold">
                    Ketidakhadiran
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-black px-2 py-1">Sakit</td>
                  <td className="w-10 border border-black px-2 py-1 text-center">{data.kehadiran.sakit}</td>
                  <td className="w-14 border border-black px-2 py-1">hari</td>
                </tr>
                <tr>
                  <td className="border border-black px-2 py-1">Izin</td>
                  <td className="border border-black px-2 py-1 text-center">{data.kehadiran.izin}</td>
                  <td className="border border-black px-2 py-1">hari</td>
                </tr>
                <tr>
                  <td className="border border-black px-2 py-1">Tanpa Keterangan</td>
                  <td className="border border-black px-2 py-1 text-center">{data.kehadiran.alpa}</td>
                  <td className="border border-black px-2 py-1">hari</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="col-span-7 flex flex-col gap-2">
            <div className="border border-black">
              <div className="border-b border-black bg-stone-100 px-2 py-1 font-bold print:bg-stone-100">
                Saran Guru Kelas
              </div>
              <div className="min-h-12 px-2 py-1.5 text-[9.5pt]">{data.saranGuru || '-'}</div>
            </div>
            <div className="border border-black">
              <div className="border-b border-black bg-stone-100 px-2 py-1 font-bold print:bg-stone-100">
                Respon Orang Tua
              </div>
              <div className="min-h-10 px-2 py-1.5" />
            </div>
            {data.keputusan && (
              <div className="border border-black px-2 py-1.5 text-[9.5pt]">
                <span className="font-bold">Keputusan : </span>
                {data.keputusan}
              </div>
            )}
          </div>
        </div>

        {/* Tanda Tangan */}
        <div className="mt-8 text-[10.5pt] break-inside-avoid">
          <div className="grid grid-cols-2 gap-8">
            <div className="text-center">
              <p className="mb-16">Orang Tua,</p>
              <p>…………………………………………………..</p>
            </div>
            <div className="text-center">
              <p>{data.kotaTanggal}</p>
              <p className="mb-16">Wali Kelas {data.kelas}</p>
              <p className="font-semibold underline">{data.waliKelasNama}</p>
              <p>NIP. {data.waliKelasNip || '-'}</p>
            </div>
          </div>
          <div className="mt-6 text-center">
            <p className="mb-16">Kepala Sekolah,</p>
            <p className="font-semibold underline">{data.kepalaSekolahNama}</p>
            <p>NIP. {data.kepalaSekolahNip || '-'}</p>
          </div>
        </div>
      </article>
    </div>
  );
}
