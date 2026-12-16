import Funding, { IFunding } from "../models/Funding";
import ApiError from "../utils/ApiError";
import type { IUser } from "../models/User";
import { createPaymentIntent, isPaymentSucceeded, isStripeConfigured } from "./stripe.service";

const MIN_AMOUNT = 1;
const MAX_AMOUNT = 1_000_000;

export type CheckoutMode = "stripe" | "demo";

export interface CheckoutSession {
  mode: CheckoutMode;
  amount: number;
  currency: string;
  clientSecret?: string;
  paymentIntentId?: string;
  publishableKey?: string;
  notice?: string;
}

function normaliseAmount(raw: unknown): number {
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount < MIN_AMOUNT) {
    throw ApiError.badRequest("Please enter a valid fund amount");
  }
  if (amount > MAX_AMOUNT) throw ApiError.badRequest("Maximum single fund is 1,000,000");
  return Math.round(amount * 100) / 100;
}

/** Step 1 of "Give Fund": ask Stripe for a PaymentIntent (or use demo mode). */
export async function startCheckout(actor: IUser, rawAmount: unknown): Promise<CheckoutSession> {
  const amount = normaliseAmount(rawAmount);
  const currency = env_currency();

  if (!isStripeConfigured()) {
    return {
      mode: "demo",
      amount,
      currency,
      notice:
        "Stripe is not configured on this deployment – the fund will be recorded in demo mode.",
    };
  }

  const intent = await createPaymentIntent(Math.round(amount * 100), {
    userId: String(actor._id),
    userEmail: actor.email,
    purpose: "blood-donation-funding",
  });

  if (!intent) {
    return { mode: "demo", amount, currency, notice: "Payment gateway unavailable – demo mode." };
  }

  return {
    mode: "stripe",
    amount,
    currency,
    clientSecret: intent.client_secret ?? undefined,
    paymentIntentId: intent.id,
    publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || undefined,
  };
}

function env_currency(): string {
  return process.env.STRIPE_CURRENCY || "usd";
}

/** Step 2: persist the funding after the browser confirms the payment. */
export async function recordFunding(
  actor: IUser,
  input: { amount: unknown; paymentIntentId?: string }
): Promise<IFunding> {
  const amount = normaliseAmount(input.amount);
  const paymentIntentId = (input.paymentIntentId ?? "").trim();

  if (isStripeConfigured()) {
    if (!paymentIntentId) {
      throw ApiError.badRequest("Payment confirmation is missing");
    }
    const succeeded = await isPaymentSucceeded(paymentIntentId);
    if (!succeeded) throw ApiError.badRequest("Payment was not completed");
  }

  return Funding.create({
    userId: String(actor._id),
    userName: actor.name,
    userEmail: actor.email,
    amount,
    currency: env_currency(),
    paymentIntentId,
    status: "succeeded",
    fundingDate: new Date(),
  });
}

export interface ListFundingsOptions {
  page?: number;
  limit?: number;
  mineOnly?: string;
}

export async function listFundings(options: ListFundingsOptions) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (options.mineOnly) filter.userId = options.mineOnly;

  const [items, total, sum] = await Promise.all([
    Funding.find(filter)
      .sort({ fundingDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    Funding.countDocuments(filter).exec(),
    Funding.aggregate<{ total: number }>([
      ...(Object.keys(filter).length ? [{ $match: filter }] : []),
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]).exec(),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    totalAmount: sum[0]?.total ?? 0,
  };
}

export async function totalFunding(): Promise<number> {
  const result = await Funding.aggregate<{ total: number }>([
    { $match: { status: "succeeded" } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]).exec();
  return result[0]?.total ?? 0;
}

export default { startCheckout, recordFunding, listFundings, totalFunding };
