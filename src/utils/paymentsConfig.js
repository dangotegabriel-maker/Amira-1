// In-app Paystack checkout is for testing and for markets where store rules
// allow it. Play Store builds sell Credits through Google Play Billing.
export const paystackCheckoutEnabled = () => process.env.EXPO_PUBLIC_PAYSTACK_CHECKOUT === 'true';
export const rechargeHint = () => paystackCheckoutEnabled() ? 'Recharge your Credits to continue.' : 'Recharge is not available yet.';
