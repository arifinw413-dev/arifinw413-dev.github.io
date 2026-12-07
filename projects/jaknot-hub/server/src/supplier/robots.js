/** Minimal robots.txt policy (User-agent: * and our own token). Longest matching rule wins; Allow beats Disallow on ties. */
export function parseRobots(text, agent = 'jaknothubimporter') {
  const groups = []; let cur = null; let lastWasAgent = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(); const val = line.slice(i + 1).trim();
    if (key === 'user-agent') {
      if (!lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase()); lastWasAgent = true;
    } else if ((key === 'allow' || key === 'disallow') && cur) {
      lastWasAgent = false; if (val) cur.rules.push({ allow: key === 'allow', path: val });
    } else lastWasAgent = false;
  }
  const mine = groups.filter((g) => g.agents.includes(agent));
  const star = groups.filter((g) => g.agents.includes('*'));
  const rules = (mine.length ? mine : star).flatMap((g) => g.rules);

  const toRegex = (p) => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
  return {
    rules,
    isAllowed(pathAndQuery) {
      let best = null;
      for (const r of rules) {
        if (toRegex(r.path).test(pathAndQuery)) {
          if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
        }
      }
      return best ? best.allow : true;
    },
  };
}
