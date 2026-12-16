import { Schema, model, models, Document } from "mongoose";

export interface IFunding extends Document<string> {
  _id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  currency: string;
  paymentIntentId?: string;
  status: "succeeded" | "pending" | "failed";
  fundingDate: Date;
  createdAt: Date;
}

const fundingSchema = new Schema<IFunding>(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true, trim: true },
    userEmail: { type: String, required: true, trim: true, lowercase: true },
    amount: { type: Number, required: true, min: 1 },
    currency: { type: String, default: "usd" },
    paymentIntentId: { type: String, default: "" },
    status: {
      type: String,
      enum: ["succeeded", "pending", "failed"],
      default: "succeeded",
    },
    fundingDate: { type: Date, default: Date.now },
  },
  {
    collection: "fundings",
    timestamps: { createdAt: "createdAt", updatedAt: false },
    versionKey: false,
  }
);

const Funding = models.Funding || model<IFunding>("Funding", fundingSchema);
export default Funding;
