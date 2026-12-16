import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ok } from "../utils/respond";
import {
  startCheckout,
  recordFunding,
  listFundings,
} from "../services/funding.service";
import { isStripeConfigured } from "../services/stripe.service";

function shape(doc: Record<string, unknown>) {
  return {
    id: String(doc._id),
    userName: doc.userName ?? "",
    userEmail: doc.userEmail ?? "",
    amount: Number(doc.amount ?? 0),
    currency: doc.currency ?? "usd",
    status: doc.status ?? "succeeded",
    fundingDate: doc.fundingDate ?? "",
    paymentMethod: doc.paymentIntentId ? "stripe" : "demo",
  };
}

/** GET /api/fundings – every fund ever made (funding page table). */
export const getFundings = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 20);
  const mine = req.query.mine === "true" ? String(req.user!._id) : undefined;

  const result = await listFundings({ page, limit, mineOnly: mine });

  ok(
    res,
    result.items.map(shape),
    "Funding history",
    {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
      totalAmount: result.totalAmount,
      stripeConfigured: isStripeConfigured(),
    }
  );
});

/** POST /api/fundings/checkout – step 1: create the Stripe PaymentIntent. */
export const createCheckout = asyncHandler(async (req: Request, res: Response) => {
  const session = await startCheckout(req.user!, req.body?.amount);
  ok(res, session, "Checkout session created");
});

/** POST /api/fundings – step 2: persist the confirmed contribution. */
export const createFunding = asyncHandler(async (req: Request, res: Response) => {
  const funding = await recordFunding(req.user!, {
    amount: req.body?.amount,
    paymentIntentId: req.body?.paymentIntentId,
  });
  ok(res, shape(funding.toObject()), "Thank you for your generous contribution", undefined, 201);
});

/** GET /api/fundings/summary – used by admin & volunteer dashboard stat cards. */
export const getFundingSummary = asyncHandler(async (req: Request, res: Response) => {
  const result = await listFundings({ page: 1, limit: 1 });
  ok(res, {
    totalAmount: result.totalAmount,
    totalContributions: result.total,
    stripeConfigured: isStripeConfigured(),
  });
});

export default { getFundings, createCheckout, createFunding, getFundingSummary };
