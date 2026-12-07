/** Membersihkan kata kunci sebelum masuk ke filter PostgREST .or(...): buang karakter sintaks. */
export function safeSearch(q: string | undefined | null): string {
  return (q ?? '').replace(/[,()%*\\"'`:;]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}
