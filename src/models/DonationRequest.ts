import { Schema, model, models, Document } from "mongoose";
import { BLOOD_GROUPS } from "./User";

export type DonationStatus = "pending" | "inprogress" | "done" | "canceled";

export const DONATION_STATUSES: DonationStatus[] = [
  "pending",
  "inprogress",
  "done",
  "canceled",
];

export interface IDonationRequest extends Document<string> {
  _id: string;
  requesterName: string;
  requesterEmail: string;
  createdBy: string;
  recipientName: string;
  recipientDistrict: string;
  recipientUpazila: string;
  hospitalName: string;
  fullAddressLine: string;
  bloodGroup: (typeof BLOOD_GROUPS)[number];
  donationDate: string;
  donationTime: string;
  requestMessage: string;
  status: DonationStatus;
  donorName?: string;
  donorEmail?: string;
  createdAt: Date;
  updatedAt: Date;
}

const donationRequestSchema = new Schema<IDonationRequest>(
  {
    // Owner of the request (BetterAuth user id) – powers "my donation requests".
    createdBy: { type: String, required: true, index: true },
    requesterName: { type: String, required: true, trim: true },
    requesterEmail: { type: String, required: true, trim: true, lowercase: true },
    recipientName: { type: String, required: true, trim: true },
    recipientDistrict: { type: String, required: true, trim: true },
    recipientUpazila: { type: String, required: true, trim: true },
    hospitalName: { type: String, required: true, trim: true },
    fullAddressLine: { type: String, required: true, trim: true },
    bloodGroup: {
      type: String,
      required: true,
      enum: BLOOD_GROUPS,
    },
    donationDate: { type: String, required: true },
    donationTime: { type: String, required: true },
    requestMessage: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: DONATION_STATUSES,
      default: "pending",
      index: true,
    },
    // Filled in when a logged in donor confirms the donation (pending → inprogress)
    donorName: { type: String, default: "" },
    donorEmail: { type: String, default: "", lowercase: true },
  },
  {
    collection: "donation_requests",
    timestamps: { createdAt: "createdAt", updatedAt: "updatedAt" },
    versionKey: false,
  }
);

donationRequestSchema.index({ status: 1, createdAt: -1 });
donationRequestSchema.index({ bloodGroup: 1, recipientDistrict: 1, recipientUpazila: 1 });

const DonationRequest =
  models.DonationRequest || model<IDonationRequest>("DonationRequest", donationRequestSchema);

export default DonationRequest;
