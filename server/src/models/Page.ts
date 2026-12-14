import { Schema, model, type Types } from "mongoose";

export interface PageDocument {
  url: string;
  title: string;
  terms: string[];
  termCount: number;
  lastCrawledAt: Date;
  crawledBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const pageSchema = new Schema<PageDocument>(
  {
    url: { type: String, required: true, unique: true },
    title: { type: String, default: "" },
    terms: { type: [String], required: true },
    termCount: { type: Number, required: true },
    lastCrawledAt: { type: Date, required: true },
    crawledBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);

// Multikey index: one entry per term, each pointing back at this page.
pageSchema.index({ terms: 1 });

export const Page = model<PageDocument>("Page", pageSchema);
