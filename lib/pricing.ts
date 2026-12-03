export function calculateQuote(input: { unitPrice: number; quantity: number; taxRate: number; shipping: number }) {
  const quantity = Math.max(1, Math.floor(input.quantity));
  const unitPrice = Math.max(0, Math.round(input.unitPrice));
  const taxRate = Math.min(20, Math.max(0, input.taxRate));
  const shipping = Math.max(0, Math.round(input.shipping));
  const subtotal = unitPrice * quantity;
  const tax = Math.round((subtotal * taxRate) / 100);
  return { quantity, unitPrice, taxRate, shipping, subtotal, tax, total: subtotal + tax + shipping };
}
