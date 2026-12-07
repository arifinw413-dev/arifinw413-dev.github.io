// Pendidikan Agama: nama mapel mengikuti agama siswa; deskripsi otomatis hanya bila
// agama siswa sama dengan agama guru (aturan Excel: PA!AJ = IF(AH = AI, ...)).

export function religionSubjectName(agama: string | null | undefined): string {
  return agama ? `Pendidikan Agama ${agama} dan Budi Pekerti` : 'Pendidikan Agama dan Budi Pekerti';
}

/** true bila deskripsi harus diketik manual (topik per siswa; K9). Agama kosong juga dianggap manual. */
export function needsManualDescription(studentAgama: string | null | undefined, teacherReligion: string): boolean {
  return studentAgama !== teacherReligion;
}
