import mongoose from "mongoose";

const clickEventSchema = new mongoose.Schema({
  urlId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "ShortUrl",
    required: true,
    index: true,
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now,
  },
  referrer: {
    type: String,
    default: "Direct",
    trim: true,
  },
  device: {
    type: String,
    enum: ["Desktop", "Mobile", "Tablet"],
    default: "Desktop",
  },
  browser: {
    type: String,
    default: "Other",
    trim: true,
  },
  os: {
    type: String,
    default: "Other",
    trim: true,
  },
});

clickEventSchema.index({ urlId: 1, timestamp: -1 });

export const ClickEvent = mongoose.model("ClickEvent", clickEventSchema);
