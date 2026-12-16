import DonationRequest, {
  IDonationRequest,
  DonationStatus,
  DONATION_STATUSES,
} from "../models/DonationRequest";
import ApiError from "../utils/ApiError";
import type { IUser } from "../models/User";

export type ListScope = "public" | "own" | "all";

export interface ListOptions {
  scope: ListScope;
  actor?: IUser;
  status?: DonationStatus;
  page?: number;
  limit?: number;
  /** Optional blood-group filter used by the public directory. */
  bloodGroup?: string;
}

export async function listRequests(options: ListOptions) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(50, Math.max(1, options.limit ?? 10));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (options.scope === "public") {
    // Public directory only ever exposes open (pending) requests.
    filter.status = "pending";
  } else if (options.scope === "own") {
    if (!options.actor) throw ApiError.unauthorized();
    filter.createdBy = String(options.actor._id);
    if (options.status) filter.status = options.status;
  } else {
    if (options.status) filter.status = options.status;
  }

  if (options.bloodGroup) filter.bloodGroup = options.bloodGroup;

  const [items, total] = await Promise.all([
    DonationRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    DonationRequest.countDocuments(filter).exec(),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

/** Dashboard home: the logged-in user's 3 newest requests (hidden when empty). */
export async function recentOwnRequests(userId: string, limit = 3) {
  return DonationRequest.find({ createdBy: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean()
    .exec();
}

export async function getRequestById(id: string): Promise<IDonationRequest> {
  const request = await DonationRequest.findById(id).exec();
  if (!request) throw ApiError.notFound("Donation request not found");
  return request;
}

export interface CreateRequestInput {
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddressLine: string;
  bloodGroup: string;
  donationDate: string;
  donationTime: string;
  requestMessage: string;
}

export async function createRequest(actor: IUser, input: CreateRequestInput) {
  if (actor.status !== "active") {
    throw ApiError.forbidden("Blocked accounts cannot create donation requests");
  }

  const missing = (
    [
      "recipientName",
      "recipientDistrict",
      "recipientUpazila",
      "hospitalName",
      "fullAddressLine",
      "bloodGroup",
      "donationDate",
      "donationTime",
      "requestMessage",
    ] as const
  ).filter((key) => !String(input[key] ?? "").trim());

  if (missing.length) {
    throw ApiError.badRequest(`Please fill in: ${missing.join(", ")}`);
  }

  return DonationRequest.create({
    createdBy: String(actor._id),
    requesterName: actor.name,
    requesterEmail: actor.email,
    recipientName: input.recipientName.trim(),
    recipientDistrict: input.recipientDistrict.trim(),
    recipientUpazila: input.recipientUpazila.trim(),
    hospitalName: input.hospitalName.trim(),
    fullAddressLine: input.fullAddressLine.trim(),
    bloodGroup: input.bloodGroup,
    donationDate: input.donationDate,
    donationTime: input.donationTime,
    requestMessage: input.requestMessage.trim(),
    status: "pending",
  });
}

/** Owner or admin may edit the details of a request. */
export async function updateRequest(id: string, actor: IUser, patch: Partial<CreateRequestInput>) {
  const request = await getRequestById(id);

  const isOwner = String(request.createdBy) === String(actor._id);
  if (!isOwner && actor.role !== "admin") {
    throw ApiError.forbidden("You can only edit your own donation requests");
  }

  const editable: (keyof CreateRequestInput)[] = [
    "recipientName",
    "recipientDistrict",
    "recipientUpazila",
    "hospitalName",
    "fullAddressLine",
    "bloodGroup",
    "donationDate",
    "donationTime",
    "requestMessage",
  ];

  const update: Record<string, unknown> = {};
  for (const key of editable) {
    const value = patch[key];
    if (typeof value === "string" && value.trim()) update[key] = value.trim();
  }
  if (Object.keys(update).length === 0) throw ApiError.badRequest("Nothing to update");

  request.set(update);
  await request.save();
  return request;
}

export async function deleteRequest(id: string, actor: IUser) {
  const request = await getRequestById(id);

  const isOwner = String(request.createdBy) === String(actor._id);
  if (!isOwner && actor.role !== "admin") {
    throw ApiError.forbidden("You can only delete your own donation requests");
  }

  await request.deleteOne();
  return { id };
}

/**
 * Status transition rules
 * ─ admin       : any request, any status
 * ─ volunteer   : any request, any status  (their only privilege on this page)
 * ─ donor       : own request only, and only inprogress → done | canceled
 */
export async function updateStatus(id: string, actor: IUser, nextStatus: DonationStatus) {
  if (!DONATION_STATUSES.includes(nextStatus)) {
    throw ApiError.badRequest("Invalid donation status");
  }

  const request = await getRequestById(id);
  const isOwner = String(request.createdBy) === String(actor._id);

  if (actor.role === "admin" || actor.role === "volunteer") {
    request.status = nextStatus;
    await request.save();
    return request;
  }

  if (!isOwner) {
    throw ApiError.forbidden("You can only update the status of your own requests");
  }
  if (request.status !== "inprogress") {
    throw ApiError.badRequest("Status can only be changed while the request is in progress");
  }
  if (nextStatus !== "done" && nextStatus !== "canceled") {
    throw ApiError.badRequest("An in-progress request can only be marked done or canceled");
  }

  request.status = nextStatus;
  await request.save();
  return request;
}

/** Details page → Donate modal → confirm: pending → inprogress + donor info. */
export async function confirmDonation(id: string, actor: IUser) {
  if (actor.status !== "active") {
    throw ApiError.forbidden("Blocked accounts cannot confirm a donation");
  }

  const request = await getRequestById(id);

  if (request.status !== "pending") {
    throw ApiError.conflict(
      request.status === "inprogress"
        ? "This donation is already being handled by another donor"
        : "This donation request is no longer open"
    );
  }

  request.status = "inprogress";
  request.donorName = actor.name;
  request.donorEmail = actor.email;
  await request.save();
  return request;
}

export default {
  listRequests,
  recentOwnRequests,
  getRequestById,
  createRequest,
  updateRequest,
  deleteRequest,
  updateStatus,
  confirmDonation,
};
