const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const paymentPatterns = {
  paypal_url:/^https:\/\/(www\.)?(paypal\.me\/[A-Za-z0-9]+\/?|paypal\.com\/(paypalme\/[A-Za-z0-9]+\/?|ncp\/payment\/[A-Za-z0-9]+\/?))$/,
  stripe_url:/^https:\/\/buy\.stripe\.com\/[A-Za-z0-9]+\/?$/,
};

export const paymentLink = (field,value) => paymentPatterns[field].test(value) ? value : '';
export const invoiceAmount = cents => money.format(cents / 100);

export function invoiceCents(amount) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) return null;
  const value = Math.round(Number(amount) * 100);
  return value > 0 && value <= 1000000 ? value : null;
}

export function invoiceDraft(text) {
  if (!/^(?:(?:please\s+)?(?:draft|create|write|make|send|add|log)\s+(?:an?\s+)?(?:unpaid\s+)?(?:invoice|unpaid session)|invoice\s+for)\b/i.test(text.trim())) return null;
  const amount = text.match(/\$\s*(\d+(?:\.\d{1,2})?)\b|\b(\d+(?:\.\d{1,2})?)\s+dollars\b/i);
  return { amount:amount?.[1] || amount?.[2] || '' };
}
