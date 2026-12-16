import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/token";
import ApiError from "../utils/ApiError";
import { findUserById } from "../services/user.service";
import type { IUser, UserRole, UserStatus } from "../models/User";

/**
 * JWT verification for every private API.
 * The token is issued by the Next.js (BetterAuth) app and verified here with
 * the shared secret; the user document is then re-read from MongoDB so that
 * role/status changes made by an admin take effect immediately.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw ApiError.unauthorized("Missing access token – please sign in");
    }

    const token = header.slice(7).trim();
    const payload = verifyAccessToken(token);

    const user = await findUserById(payload.sub);
    if (!user) throw ApiError.unauthorized("Account no longer exists");

    // NOTE: blocked users are still allowed to authenticate so they can see
    // their dashboard. Actions that demand an active account (creating a
    // donation request, confirming a donation) are guarded by `requireStatus`.
    req.auth = payload;
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/** Same as `requireAuth` but never rejects blocked users (used for read-only access). */
export async function attachUserIfPresent(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) return next();
    const payload = verifyAccessToken(header.slice(7).trim());
    const user = await findUserById(payload.sub);
    if (user) {
      req.auth = payload;
      req.user = user;
    }
    next();
  } catch {
    // Token invalid/expired on an optional-auth route → treat as anonymous.
    next();
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role as UserRole)) {
      return next(
        ApiError.forbidden(`This area is restricted to ${roles.join(" or ")} accounts`)
      );
    }
    next();
  };
}

export function requireStatus(status: UserStatus) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (req.user.status !== status) {
      return next(
        ApiError.forbidden(
          status === "active"
            ? "Blocked accounts cannot perform this action"
            : "This action requires a blocked account"
        )
      );
    }
    next();
  };
}

export const requireAdmin = requireRole("admin");
export const requireAdminOrVolunteer = requireRole("admin", "volunteer");

export default requireAuth;
