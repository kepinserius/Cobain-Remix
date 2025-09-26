/**
 * Format price from cents to display currency
 * @param priceInCents - Price in cents (integer)
 * @param currency - Currency code (default: USD)
 * @returns Formatted price string
 */
export function formatPrice(priceInCents: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(priceInCents / 100);
}

/**
 * Calculate total from items with price and quantity
 * @param items - Array of items with price (in cents) and quantity
 * @returns Total in cents
 */
export function calculateTotal(items: Array<{price: number, quantity: number}>): number {
  return items.reduce((total, item) => total + (item.price * item.quantity), 0);
}