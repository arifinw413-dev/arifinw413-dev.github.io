import { useCallback, useState } from 'react';
import { reviewSignature } from '../utils/myProducts';

const KEY = 'jaknot.handledChanges';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };

/**
 * "I handled this change" marks, kept in this browser. A mark only counts while the supplier price/stock still
 * matches what you reviewed, so a new change brings the product back automatically.
 */
export function useReviewed() {
  const [marks, setMarks] = useState(read);
  const save = (next) => { setMarks(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: marks last until reload */ } };
  const isHandled = useCallback((product) => marks[product.sku] === reviewSignature(product), [marks]);
  const markHandled = (product) => save({ ...marks, [product.sku]: reviewSignature(product) });
  const undo = (product) => { const { [product.sku]: _gone, ...rest } = marks; save(rest); };
  return { isHandled, markHandled, undo };
}
