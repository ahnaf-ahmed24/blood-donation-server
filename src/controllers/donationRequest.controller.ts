import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ok } from "../utils/respond";
import ApiError from "../utils/ApiError";
import {
  listRequests,
  recentOwnRequests,
  getRequestById,
  createRequest,
  updateRequest,
  deleteRequest,
  updateStatus,
  confirmDonation,
} from "../services/donationRequest.service";
import type { DonationStatus } from "../models/DonationRequest";

type Scope = "public" | "own" | "all";

function readStatus(raw: unknown): DonationStatus | undefined {
  if (raw === undefined || raw === "" || raw === "all") return undefined;
  const value = String(raw);
  if (!["pending", "inprogress", "done", "canceled"].includes(value)) {
    throw ApiError.badRequest("Filter must be pending, inprogress, done or canceled");
  }
  return value as DonationStatus;
}

function shape(doc: Record<string, unknown>) {
  return {
    id: String(doc._id),
    createdBy: doc.createdBy ?? "",
    requesterName: doc.requesterName ?? "",
    requesterEmail: doc.requesterEmail ?? "",
    recipientName: doc.recipientName ?? "",
    recipientDistrict: doc.recipientDistrict ?? "",
    recipientUpazila: doc.recipientUpazila ?? "",
    hospitalName: doc.hospitalName ?? "",
    fullAddressLine: doc.fullAddressLine ?? "",
    bloodGroup: doc.bloodGroup ?? "",
    donationDate: doc.donationDate ?? "",
    donationTime: doc.donationTime ?? "",
    requestMessage: doc.requestMessage ?? "",
    status: doc.status ?? "pending",
    donorName: doc.donorName ?? "",
    donorEmail: doc.donorEmail ?? "",
    createdAt: doc.createdAt ?? "",
    updatedAt: doc.updatedAt ?? "",
  };
}

/** GET /api/donation-requests/public – only pending requests, no auth needed. */
export const getPublicRequests = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 12);
  const bloodGroup = (req.query.bloodGroup as string | undefined)?.trim();

  const result = await listRequests({ scope: "public", page, limit, bloodGroup });

  ok(
    res,
    result.items.map(shape),
    "Pending donation requests",
    { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages }
  );
});

/** GET /api/donation-requests/mine – the signed-in user's own requests. */
export const getMyRequests = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);
  const status = readStatus(req.query.status);

  const result = await listRequests({
    scope: "own",
    actor: req.user!,
    status,
    page,
    limit,
  });

  ok(
    res,
    result.items.map(shape),
    "Your donation requests",
    { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages }
  );
});

/** GET /api/donation-requests/all – admin & volunteer: every request in the system. */
export const getAllRequests = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);
  const status = readStatus(req.query.status);

  const result = await listRequests({ scope: "all", actor: req.user!, status, page, limit });

  ok(
    res,
    result.items.map(shape),
    "All donation requests",
    { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages }
  );
});

/** GET /api/donation-requests/recent – dashboard home (max 3, own requests). */
export const getRecentMine = asyncHandler(async (req: Request, res: Response) => {
  const rows = await recentOwnRequests(String(req.user!._id), 3);
  ok(res, rows.map(shape), "Your recent donation requests", { total: rows.length });
});

/** GET /api/donation-requests/:id – full details for the private details page. */
export const getRequestDetails = asyncHandler(async (req: Request, res: Response) => {
  const request = await getRequestById(req.params.id);
  ok(res, shape(request as unknown as Record<string, unknown>), "Donation request details");
});

/** POST /api/donation-requests – create (active users only). */
export const createDonationRequest = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body ?? {};
  const request = await createRequest(req.user!, {
    recipientName: body.recipientName,
    recipientDistrict: body.recipientDistrict,
    recipientUpazila: body.recipientUpazila,
    hospitalName: body.hospitalName,
    fullAddressLine: body.fullAddressLine,
    bloodGroup: body.bloodGroup,
    donationDate: body.donationDate,
    donationTime: body.donationTime,
    requestMessage: body.requestMessage,
  });

  ok(res, shape(request.toObject()), "Donation request created", undefined, 201);
});

/** PATCH /api/donation-requests/:id – edit (owner or admin). */
export const editDonationRequest = asyncHandler(async (req: Request, res: Response) => {
  const request = await updateRequest(req.params.id, req.user!, req.body ?? {});
  ok(res, shape(request.toObject()), "Donation request updated");
});

/** DELETE /api/donation-requests/:id – delete after client-side confirmation. */
export const removeDonationRequest = asyncHandler(async (req: Request, res: Response) => {
  await deleteRequest(req.params.id, req.user!);
  ok(res, { id: req.params.id }, "Donation request deleted");
});

/** PATCH /api/donation-requests/:id/status – role aware status transition. */
export const changeDonationStatus = asyncHandler(async (req: Request, res: Response) => {
  const status = req.body?.status as DonationStatus;
  if (!status) throw ApiError.badRequest("Status is required");

  const request = await updateStatus(req.params.id, req.user!, status);
  ok(res, shape(request.toObject()), "Donation status updated");
});

/** POST /api/donation-requests/:id/donate – pending → inprogress with donor info. */
export const donateToRequest = asyncHandler(async (req: Request, res: Response) => {
  const request = await confirmDonation(req.params.id, req.user!);
  ok(res, shape(request.toObject()), "Thank you! Your donation has been confirmed");
});

export default {
  getPublicRequests,
  getMyRequests,
  getAllRequests,
  getRecentMine,
  getRequestDetails,
  createDonationRequest,
  editDonationRequest,
  removeDonationRequest,
  changeDonationStatus,
  donateToRequest,
};
