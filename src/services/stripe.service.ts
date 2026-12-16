import Stripe from "stripe";
import env from "../config/env";
import logger from "../utils/logger";

let stripeClient: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(env.stripe.secretKey);
}

export function getStripe(): Stripe | null {
  if (!isStripeConfigured()) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(env.stripe.secretKey);
  }
  return stripeClient;
}

/**
 * Creates the PaymentIntent the browser confirms with Stripe.js.
 * Returns `null` when Stripe keys are not configured so the caller can fall
 * back to the built-in demo checkout (keeps the live site usable out of the box).
 */
export async function createPaymentIntent(amountInCents: number, metadata: Record<string, string>) {
  const stripe = getStripe();
  if (!stripe) {
    logger.warn("Stripe key missing – falling back to demo checkout");
    return null;
  }

  return stripe.paymentIntents.create({
    amount: amountInCents,
    currency: env.stripe.currency,
    automatic_payment_methods: { enabled: true },
    metadata,
  });
}

/** Server-side confirmation – never trust the browser about a payment state. */
export async function isPaymentSucceeded(paymentIntentId: string): Promise<boolean> {
  const stripe = getStripe();
  if (!stripe) return true; // demo mode
  try {
    const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
    return intent.status === "succeeded";
  } catch {
    return false;
  }
}

export default { isStripeConfigured, getStripe, createPaymentIntent, isPaymentSucceeded };
