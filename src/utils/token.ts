import jwt, { SignOptions } from "jsonwebtoken";
import env from "../config/env";
import ApiError from "./ApiError";

export interface AccessTokenPayload {
  /** BetterAuth user id (MongoDB `_id` of the `user` collection) */
  sub: string;
  email: string;
  role: UserRole;
}

export type UserRole = "donor" | "volunteer" | "admin";
export type UserStatus = "active" | "blocked";

export const USER_ROLES: UserRole[] = ["donor", "volunteer", "admin"];
export const USER_STATUSES: UserStatus[] = ["active", "blocked"];

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions["expiresIn"],
    issuer: "lifelink-api",
    audience: "lifelink-client",
  };
  return jwt.sign(payload, env.jwtSecret, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.jwtSecret, {
      issuer: "lifelink-api",
      audience: "lifelink-client",
    }) as jwt.JwtPayload;

    if (!decoded.sub || !decoded.email) {
      throw ApiError.unauthorized("Token is missing required claims");
    }

    return {
      sub: String(decoded.sub),
      email: String(decoded.email),
      role: (decoded.role as UserRole) ?? "donor",
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const message =
      error instanceof jwt.TokenExpiredError
        ? "Your session has expired, please sign in again"
        : "Invalid or malformed access token";
    throw ApiError.unauthorized(message);
  }
}

export default { signAccessToken, verifyAccessToken };
