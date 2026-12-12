'use client';

import { AddToCartButton, AddToWishlistButton } from './collection-actions';

export function PdpPurchaseBar({
  artworkId,
  purchasable,
  priceLabel,
  saved = false,
  nextPath,
}) {
  if (!purchasable) {
    return null;
  }

  return (
    <div className="pdp-purchase-bar" data-testid="pdp-purchase-bar" role="region" aria-label="Acquire this work">
      <p className="pdp-purchase-bar-price">{priceLabel}</p>
      <div className="pdp-purchase-bar-actions">
        <AddToCartButton artworkId={artworkId} purchasable={purchasable} nextPath={nextPath} compact />
        <AddToWishlistButton
          artworkId={artworkId}
          saved={saved}
          nextPath={nextPath}
          compact
          className="pdp-purchase-bar-wishlist"
        />
      </div>
    </div>
  );
}
