import { useMemo, useState } from 'react';
import {
  calculatePricing,
  combinedMarketplaceFeePct,
  marketplaceDeductions,
  LISTING_PRICE_STEP,
} from '../utils/pricing';

/** Calculator state for the Product Details page. All maths lives in utils/pricing.js. */
export function useProductPricing(product) {
  const [packingFee, setPackingFee] = useState(3000);
  const [markupPct, setMarkupPct] = useState(30);
  const [additionalCosts, setAdditionalCosts] = useState(product?.additionalCosts || 0);
  const [marketplaceFeePct, setMarketplaceFeePct] = useState(combinedMarketplaceFeePct());

  const pricing = useMemo(
    () =>
      calculatePricing({
        supplierPrice: product?.supplierPrice || 0,
        packingFee,
        additionalCosts,
        markupPct,
        marketplaceFeePct,
        roundUpTo: LISTING_PRICE_STEP,
      }),
    [product, packingFee, additionalCosts, markupPct, marketplaceFeePct],
  );
  const deductions = useMemo(() => marketplaceDeductions(pricing.sellingPrice), [pricing.sellingPrice]);

  return {
    pricing,
    deductions,
    packingFee,
    setPackingFee,
    markupPct,
    setMarkupPct,
    additionalCosts,
    setAdditionalCosts,
    marketplaceFeePct,
    setMarketplaceFeePct,
  };
}
