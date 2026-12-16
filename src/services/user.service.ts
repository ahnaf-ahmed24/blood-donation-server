import mongoose from "mongoose";
import User, { IUser, UserRole, UserStatus, BLOOD_GROUPS } from "../models/User";
import ApiError from "../utils/ApiError";

/**
 * BetterAuth's MongoDB adapter may persist the id as a generated string or as a
 * native ObjectId depending on version, so every lookup is tried both ways.
 */
export async function findUserById(id: string): Promise<IUser | null> {
  if (!id) return null;

  const or: Record<string, unknown>[] = [{ _id: id }];
  if (mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id) {
    or.push({ _id: new mongoose.Types.ObjectId(id) });
  }

  return User.findOne({ $or: or }).exec();
}

export async function requireUserById(id: string): Promise<IUser> {
  const user = await findUserById(id);
  if (!user) throw ApiError.notFound("User not found");
  return user;
}

export async function findUserByEmail(email: string): Promise<IUser | null> {
  if (!email) return null;
  return User.findOne({ email: email.toLowerCase().trim() }).exec();
}

export interface ProfileUpdate {
  name?: string;
  avatar?: string;
  image?: string;
  bloodGroup?: string;
  district?: string;
  upazila?: string;
}

/**
 * Profile fields a user may edit themselves.
 * `email` is intentionally NOT editable – it is the BetterAuth login identity.
 */
export async function updateOwnProfile(
  userId: string,
  patch: ProfileUpdate
): Promise<IUser> {
  const user = await requireUserById(userId);

  const allowed: ProfileUpdate = {};
  if (typeof patch.name === "string" && patch.name.trim()) allowed.name = patch.name.trim();
  if (typeof patch.avatar === "string") {
    allowed.avatar = patch.avatar.trim();
    allowed.image = patch.avatar.trim(); // keep BetterAuth's `image` in sync
  }
  if (typeof patch.bloodGroup === "string") {
    if (!BLOOD_GROUPS.includes(patch.bloodGroup as never)) {
      throw ApiError.badRequest("Please choose a valid blood group");
    }
    allowed.bloodGroup = patch.bloodGroup;
  }
  if (typeof patch.district === "string") allowed.district = patch.district.trim();
  if (typeof patch.upazila === "string") allowed.upazila = patch.upazila.trim();

  if (Object.keys(allowed).length === 0) {
    throw ApiError.badRequest("Nothing to update");
  }

  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: { ...allowed, updatedAt: new Date() } },
    { new: true, runValidators: true }
  ).exec();

  if (!updated) throw ApiError.notFound("User not found");
  return updated;
}

export interface ListUsersOptions {
  status?: UserStatus;
  role?: UserRole;
  search?: string;
  page?: number;
  limit?: number;
}

export async function listUsers(options: ListUsersOptions) {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? 10));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (options.status) filter.status = options.status;
  if (options.role) filter.role = options.role;
  if (options.search) {
    const regex = { $regex: options.search.trim(), $options: "i" };
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    User.countDocuments(filter).exec(),
  ]);

  return { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export interface AdminUserPatch {
  status?: UserStatus;
  role?: UserRole;
}

/**
 * Admin only: block/unblock a user or promote them to volunteer/admin.
 * The admin performing the action can never demote or block themselves.
 */
export async function adminUpdateUser(targetId: string, patch: AdminUserPatch, actor: IUser) {
  const target = await requireUserById(targetId);

  if (String(target._id) === String(actor._id)) {
    if (patch.status === "blocked") {
      throw ApiError.badRequest("You cannot block your own account");
    }
    if (patch.role && patch.role !== "admin") {
      throw ApiError.badRequest("You cannot remove your own admin role");
    }
  }

  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.status) {
    if (!["active", "blocked"].includes(patch.status)) {
      throw ApiError.badRequest("Status must be 'active' or 'blocked'");
    }
    update.status = patch.status;
  }
  if (patch.role) {
    if (!["donor", "volunteer", "admin"].includes(patch.role)) {
      throw ApiError.badRequest("Role must be 'donor', 'volunteer' or 'admin'");
    }
    update.role = patch.role;
  }

  const updated = await User.findByIdAndUpdate(target._id, { $set: update }, { new: true }).exec();
  if (!updated) throw ApiError.notFound("User not found");
  return updated;
}

export interface DonorSearchOptions {
  bloodGroup?: string;
  district?: string;
  upazila?: string;
  limit?: number;
}

/** Public donor directory – only active accounts are ever discoverable. */
export async function searchDonors(options: DonorSearchOptions) {
  const filter: Record<string, unknown> = { status: "active" };
  if (options.bloodGroup) filter.bloodGroup = options.bloodGroup;
  if (options.district) filter.district = options.district;
  if (options.upazila) filter.upazila = options.upazila;

  return User.find(filter)
    .select("name email avatar image bloodGroup district upazila role createdAt")
    .sort({ name: 1 })
    .limit(Math.min(100, Math.max(1, options.limit ?? 60)))
    .lean()
    .exec();
}

export default {
  findUserById,
  requireUserById,
  findUserByEmail,
  updateOwnProfile,
  listUsers,
  adminUpdateUser,
  searchDonors,
};
