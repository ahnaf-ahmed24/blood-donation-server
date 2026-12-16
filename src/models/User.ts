import { Schema, model, models, Types, Document } from "mongoose";

/**
 * ⚠️ This collection is written to by **BetterAuth** (MongoDB adapter) in the
 * Next.js app. The API only reads/updates profile, role and status fields, so
 * the schema mirrors BetterAuth's `user` model and stays `strict: false` to
 * tolerate any extra columns BetterAuth adds on upgrade.
 */
export type UserRole = "donor" | "volunteer" | "admin";
export type UserStatus = "active" | "blocked";

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export interface IUser extends Document<string | Types.ObjectId> {
  _id: string | Types.ObjectId;
  id: string;
  name: string;
  email: string;
  image?: string;
  avatar?: string;
  emailVerified?: boolean;
  role: UserRole;
  status: UserStatus;
  bloodGroup?: string;
  district?: string;
  upazila?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    // BetterAuth stores either a generated string id or a MongoDB ObjectId.
    _id: { type: Schema.Types.Mixed },
    name: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, index: true, default: "" },
    image: { type: String, default: "" },
    avatar: { type: String, default: "" },
    emailVerified: { type: Boolean, default: false },
    role: {
      type: String,
      enum: ["donor", "volunteer", "admin"],
      default: "donor",
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "blocked"],
      default: "active",
      index: true,
    },
    bloodGroup: { type: String, default: "" },
    district: { type: String, default: "" },
    upazila: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    collection: "user",
    strict: false,
    timestamps: false,
    versionKey: false,
  }
);

// Support look-ups performed with either representation of the id.
userSchema.index({ bloodGroup: 1, district: 1, upazila: 1 });

const User = models.User || model<IUser>("User", userSchema);
export default User;
