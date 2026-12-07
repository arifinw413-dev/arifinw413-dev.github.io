/** Pricing rules storage. The list is always returned in priority order (position, then id). */
const nowIso = () => new Date().toISOString();

const toRule = (r) => r && ({
  id: r.id, name: r.name, marketplace: r.marketplace,
  match: { brand: r.brand, keyword: r.keyword, minCost: r.min_cost, maxCost: r.max_cost },
  markupPct: r.markup_pct, marketplaceFeePct: r.fee_pct, enabled: !!r.enabled, position: r.position,
});

export function createRulesRepo(db) {
  const rows = () => db.prepare('SELECT * FROM pricing_rules ORDER BY position, id').all();
  const get = (id) => toRule(db.prepare('SELECT * FROM pricing_rules WHERE id = ?').get(id));
  const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const cols = (r) => [r.name, r.marketplace, r.match.brand ?? null, r.match.keyword ?? null, r.match.minCost ?? null, r.match.maxCost ?? null, r.markupPct, r.marketplaceFeePct ?? null, r.enabled ? 1 : 0];

  return {
    list: () => rows().map(toRule),
    get,
    create(rule, now = nowIso()) {
      const pos = (db.prepare('SELECT COALESCE(MAX(position), 0) AS p FROM pricing_rules').get().p) + 1;
      const info = db.prepare('INSERT INTO pricing_rules (name, marketplace, brand, keyword, min_cost, max_cost, markup_pct, fee_pct, enabled, position, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(...cols(rule), pos, now, now);
      return get(Number(info.lastInsertRowid));
    },
    update(id, rule, now = nowIso()) {
      const r = db.prepare('UPDATE pricing_rules SET name=?, marketplace=?, brand=?, keyword=?, min_cost=?, max_cost=?, markup_pct=?, fee_pct=?, enabled=?, updated_at=? WHERE id=?').run(...cols(rule), now, id);
      return r.changes ? get(id) : null;
    },
    remove: (id) => db.prepare('DELETE FROM pricing_rules WHERE id = ?').run(id).changes > 0,
    /** Moves a rule one place up (higher priority) or down. Returns false when it does not exist; no-op at the ends. */
    move(id, direction) {
      return tx(() => {
        const list = rows();
        const i = list.findIndex((r) => r.id === id);
        if (i < 0) return false;
        const j = direction === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= list.length) return true;
        // Re-number from 1 so the swap is exact even when positions had gaps or ties.
        const order = list.map((r) => r.id);
        [order[i], order[j]] = [order[j], order[i]];
        const upd = db.prepare('UPDATE pricing_rules SET position = ? WHERE id = ?');
        order.forEach((rid, k) => upd.run(k + 1, rid));
        return true;
      });
    },
  };
}
