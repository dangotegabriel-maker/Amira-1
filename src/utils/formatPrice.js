export const formatPrice = (amountMinor, currency) => {
  const major = (Number(amountMinor) || 0) / 100;
  const symbol = currency === 'GHS' ? 'GH₵' : `${currency} `;
  return `${symbol}${major % 1 === 0 ? major.toFixed(0) : major.toFixed(2)}`;
};
