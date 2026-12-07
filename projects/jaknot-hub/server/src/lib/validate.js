import { ValidationError } from './errors.js';

/** Tiny dependency-free validators. Each collects problems; call `done()` to throw them all at once. */
export function createValidator() {
  const problems = [];
  const add = (field, message) => problems.push({ field, message });
  return {
    int(value, field, { min = -Infinity, max = Infinity, def, required = false } = {}) {
      if (value === undefined || value === '' || value === null) {
        if (required && def === undefined) add(field, 'is required');
        return def;
      }
      const n = Number(value);
      if (!Number.isInteger(n)) { add(field, 'must be an integer'); return def; }
      if (n < min || n > max) { add(field, `must be between ${min} and ${max}`); return def; }
      return n;
    },
    num(value, field, { min = -Infinity, max = Infinity, def, required = false } = {}) {
      if (value === undefined || value === '' || value === null) {
        if (required && def === undefined) add(field, 'is required');
        return def;
      }
      const n = Number(value);
      if (!Number.isFinite(n)) { add(field, 'must be a number'); return def; }
      if (n < min || n > max) { add(field, `must be between ${min} and ${max}`); return def; }
      return n;
    },
    str(value, field, { max = 200, def, required = false } = {}) {
      if (value === undefined || value === null || value === '') {
        if (required) add(field, 'is required');
        return def;
      }
      if (typeof value !== 'string') { add(field, 'must be a string'); return def; }
      const t = value.trim();
      if (t.length > max) { add(field, `must be at most ${max} characters`); return def; }
      return t;
    },
    oneOf(value, field, allowed, def) {
      if (value === undefined || value === '') return def;
      if (!allowed.includes(value)) { add(field, `must be one of: ${allowed.join(', ')}`); return def; }
      return value;
    },
    bool(value, field, def = false) {
      if (value === undefined || value === '') return def;
      if (value === true || value === 'true' || value === '1') return true;
      if (value === false || value === 'false' || value === '0') return false;
      add(field, 'must be true or false');
      return def;
    },
    fail: add,
    done() { if (problems.length) throw new ValidationError(problems); },
  };
}
