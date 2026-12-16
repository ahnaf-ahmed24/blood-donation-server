import { Schema, model, models, Document } from "mongoose";

export interface IContactMessage extends Document<string> {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: Date;
}

const contactMessageSchema = new Schema<IContactMessage>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, default: "General enquiry", trim: true },
    message: { type: String, required: true, trim: true },
  },
  {
    collection: "contact_messages",
    timestamps: { createdAt: "createdAt", updatedAt: false },
    versionKey: false,
  }
);

const ContactMessage =
  models.ContactMessage || model<IContactMessage>("ContactMessage", contactMessageSchema);

export default ContactMessage;
