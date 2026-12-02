'use strict';
// Paystack is the card and mobile money processor. Credits are only granted
// after the server re-verifies a transaction with Paystack's API, either from
// the app's verify call or from a signed webhook.
const crypto = require('node:crypto');

const API = 'https://api.paystack.co';

const createPaystack = ({ secretKey, fetchImpl = globalThis.fetch }) => {
  const key = () => {
    const value = typeof secretKey === 'function' ? secretKey() : secretKey;
    if (typeof value !== 'string' || !/^sk_(test|live)_/.test(value)) throw new Error('Paystack is not configured.');
    return value;
  };
  const request = async (path, { method = 'GET', body } = {}) => {
    const response = await fetchImpl(`${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    let payload = null;
    try { payload = await response.json(); } catch (_) { payload = null; }
    if (!response.ok || !payload || payload.status !== true) {
      throw new Error(payload?.message || `Paystack request failed (${response.status}).`);
    }
    return payload.data;
  };
  const initialize = async ({ reference, email, amountMinor, currency, callbackUrl, metadata }) => {
    const data = await request('/transaction/initialize', { method: 'POST', body: {
      reference, email, amount: amountMinor, currency,
      ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      ...(metadata ? { metadata } : {}),
    } });
    if (typeof data?.authorization_url !== 'string' || !/^https:\/\//.test(data.authorization_url)) throw new Error('Paystack did not return a checkout link.');
    return { authorizationUrl: data.authorization_url, accessCode: data.access_code || null };
  };
  // Shape matches creditDomain.providerVerification.
  const verify = async ({ reference }) => {
    const data = await request(`/transaction/verify/${encodeURIComponent(reference)}`);
    return {
      success: data?.status === 'success',
      reference: data?.reference,
      providerTransactionId: data?.id == null ? '' : `paystack_${data.id}`,
      amountMinor: data?.amount,
      currency: data?.currency,
    };
  };
  const validSignature = (rawBody, signature) => {
    if (!rawBody || typeof signature !== 'string' || !signature) return false;
    const expected = crypto.createHmac('sha512', key()).update(rawBody).digest('hex');
    const a = Buffer.from(expected), b = Buffer.from(signature);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  return { initialize, verify, validSignature };
};

module.exports = { createPaystack };
