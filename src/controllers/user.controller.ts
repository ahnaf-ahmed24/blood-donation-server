import { Request, Response } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { ok } from "../utils/respond";
import ApiError from "../utils/ApiError";
import {
  listUsers,
  updateOwnProfile,
  adminUpdateUser,
  searchDonors,
} from "../services/user.service";
import type { UserRole, UserStatus } from "../models/User";

/** GET /api/users/me – profile of the signed-in user (never exposes secrets). */
export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = req.user!;
  ok(res, {
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar || user.image || "",
    bloodGroup: user.bloodGroup ?? "",
    district: user.district ?? "",
    upazila: user.upazila ?? "",
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  });
});

/** PATCH /api/users/me – edit own profile (email is intentionally read-only). */
export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const { name, avatar, bloodGroup, district, upazila } = req.body ?? {};

  const updated = await updateOwnProfile(String(req.user!._id), {
    name,
    avatar,
    bloodGroup,
    district,
    upazila,
  });

  ok(
    res,
    {
      id: String(updated._id),
      name: updated.name,
      email: updated.email,
      avatar: updated.avatar || updated.image || "",
      bloodGroup: updated.bloodGroup ?? "",
      district: updated.district ?? "",
      upazila: updated.upazila ?? "",
      role: updated.role,
      status: updated.status,
    },
    "Profile updated successfully"
  );
});

/** GET /api/users – admin directory with status filter + pagination. */
export const getAllUsers = asyncHandler(async (req: Request, res: Response) => {
  const status = req.query.status as UserStatus | undefined;
  const role = req.query.role as UserRole | undefined;
  const search = (req.query.search as string | undefined) ?? "";
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);

  if (status && !["active", "blocked"].includes(status)) {
    throw ApiError.badRequest("Status filter must be 'active' or 'blocked'");
  }

  const result = await listUsers({ status, role, search, page, limit });

  ok(
    res,
    result.items.map((user) => ({
      id: String(user._id),
      avatar: user.avatar || user.image || "",
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
      bloodGroup: user.bloodGroup ?? "",
      district: user.district ?? "",
      upazila: user.upazila ?? "",
      createdAt: user.createdAt,
    })),
    "Users fetched",
    { page: result.page, limit: result.limit, total: result.total, totalPages: result.totalPages }
  );
});

/** PATCH /api/users/:id – admin block/unblock and role changes. */
export const updateUserByAdmin = asyncHandler(async (req: Request, res: Response) => {
  const { status, role } = req.body ?? {};
  const updated = await adminUpdateUser(
    req.params.id,
    { status, role },
    req.user!
  );

  ok(
    res,
    {
      id: String(updated._id),
      name: updated.name,
      email: updated.email,
      role: updated.role,
      status: updated.status,
      avatar: updated.avatar || updated.image || "",
    },
    status ? `User ${status === "blocked" ? "blocked" : "unblocked"}` : "User role updated"
  );
});

/** GET /api/donors/search?bloodGroup=&district=&upazila= – public donor finder. */
export const searchDonorDirectory = asyncHandler(async (req: Request, res: Response) => {
  const bloodGroup = (req.query.bloodGroup as string | undefined)?.trim();
  const district = (req.query.district as string | undefined)?.trim();
  const upazila = (req.query.upazila as string | undefined)?.trim();

  if (!bloodGroup && !district && !upazila) {
    throw ApiError.badRequest("Choose at least one search criterion");
  }

  const donors = await searchDonors({ bloodGroup, district, upazila });

  ok(
    res,
    donors.map((d) => ({
      id: String(d._id),
      name: d.name,
      email: d.email,
      avatar: d.avatar || d.image || "",
      bloodGroup: d.bloodGroup ?? "",
      district: d.district ?? "",
      upazila: d.upazila ?? "",
      role: d.role,
    })),
    `${donors.length} donor${donors.length === 1 ? "" : "s"} found`,
    { total: donors.length }
  );
});

export default {
  getMe,
  updateMe,
  getAllUsers,
  updateUserByAdmin,
  searchDonorDirectory,
};
