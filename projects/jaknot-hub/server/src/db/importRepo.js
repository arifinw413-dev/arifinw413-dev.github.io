const nowIso = () => new Date().toISOString();
const toJob = (r) => r && ({
  id: r.id, status: r.status, categoryName: r.category_name, sourcePath: r.source_url, limit: r.limit_count,
  discovered: r.discovered, created: r.created, updated: r.updated, unchanged: r.unchanged, skipped: r.skipped,
  errors: JSON.parse(r.errors_json || '[]'), stopReason: r.stop_reason, startedAt: r.started_at, finishedAt: r.finished_at,
});

export function createImportRepo(db) {
  return {
    create({ categoryName, sourcePath, limit }) {
      const r = db.prepare("INSERT INTO import_jobs (status, category_name, source_url, limit_count, started_at) VALUES ('running',?,?,?,?)").run(categoryName ?? null, sourcePath ?? null, limit, nowIso());
      return Number(r.lastInsertRowid);
    },
    save(id, s) {
      db.prepare('UPDATE import_jobs SET status=?, discovered=?, created=?, updated=?, unchanged=?, skipped=?, errors_json=?, stop_reason=?, finished_at=? WHERE id=?')
        .run(s.status, s.discovered, s.created, s.updated, s.unchanged, s.skipped, JSON.stringify(s.errors.slice(0, 50)), s.stopReason ?? null, s.finishedAt ?? null, id);
    },
    latest: () => toJob(db.prepare('SELECT * FROM import_jobs ORDER BY id DESC LIMIT 1').get()),
    markStaleRunningAsFailed() {
      db.prepare("UPDATE import_jobs SET status='failed', stop_reason='SERVER_RESTARTED', finished_at=? WHERE status='running'").run(nowIso());
    },
  };
}
