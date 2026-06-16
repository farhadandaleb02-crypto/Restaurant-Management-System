function calculateTax(subtotal, taxRate = Number(process.env.TAX_RATE || 0.05)) {
  const amount = Number(subtotal || 0);
  const rate = Number(taxRate || 0);
  return Number((amount * rate).toFixed(2));
}

module.exports = { calculateTax };
