#!/usr/bin/env python3
"""Ekspor sheet "Data Siswa" dari RAPORT PM SD (.xlsm/.xlsx) ke CSV untuk diimpor aplikasi.

Pemakaian:  python3 scripts/excel_to_students_csv.py "RAPORT PM SD kelas 2.xlsm" siswa.csv
Perlu:      pip install openpyxl
File Excel hanya dibaca (tidak diubah). Baris tanpa nama dilewati.
Letak kolom mengikuti template (baris data mulai baris 6, maks. 50 siswa).
"""
import csv
import sys

import openpyxl
from openpyxl.utils import column_index_from_string as ci

# kolom Excel -> nama kolom CSV
COLUMNS = [
    ("B", "nis"), ("C", "nisn"), ("D", "nama"), ("E", "jenis_kelamin"), ("F", "tempat_lahir"),
    ("G", "tanggal_lahir"), ("H", "agama"), ("I", "pendidikan_sebelumnya"), ("J", "alamat"),
    ("K", "ayah_nama"), ("L", "ibu_nama"), ("M", "ayah_pekerjaan"), ("N", "ibu_pekerjaan"),
    ("O", "ortu_jalan"), ("P", "ortu_desa"), ("Q", "ortu_kecamatan"), ("R", "ortu_kabupaten"),
    ("S", "ortu_provinsi"), ("T", "wali_nama"), ("U", "wali_pekerjaan"), ("V", "wali_alamat"),
    ("W", "telepon"),
    ("AB", "tinggi_s1"), ("AC", "tinggi_s2"), ("AD", "berat_s1"), ("AE", "berat_s2"),
    ("AF", "pendengaran"), ("AG", "penglihatan"), ("AH", "gigi"), ("AI", "kesehatan_lain"),
    ("AJ", "prestasi_kesenian"), ("AK", "prestasi_olahraga"), ("AL", "prestasi_sains"),
    ("AM", "sakit"), ("AN", "izin"), ("AO", "alpa"), ("AP", "saran"),
]
FIRST_ROW, LAST_ROW = 6, 55


def main(src: str, dst: str) -> None:
    wb = openpyxl.load_workbook(src, read_only=True, data_only=True, keep_vba=False)
    ws = wb["Data Siswa"]
    idx = {name: ci(col) - 1 for col, name in COLUMNS}
    out = []
    for row in ws.iter_rows(min_row=FIRST_ROW, max_row=LAST_ROW, values_only=True):
        if row[idx["nama"]] in (None, ""):
            continue
        out.append(["" if row[idx[n]] is None else row[idx[n]] for _, n in COLUMNS])
    with open(dst, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow([n for _, n in COLUMNS])
        w.writerows(out)
    print(f"{len(out)} siswa ditulis ke {dst}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
