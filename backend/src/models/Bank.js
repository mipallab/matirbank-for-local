import mongoose from 'mongoose';

const bankSchema = new mongoose.Schema(
  {
    ownerName: {
      type: String,
      required: true,
      trim: true,
    },
    ownerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    ownerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null, // Nullable referrer
    },
    managedByTeamLeader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['active', 'collected', 'overdue'],
      default: 'active',
    },
    lastCollectionDate: {
      type: Date,
      default: null, // Null initially if never collected
    },
  },
  {
    timestamps: true,
  }
);

const Bank = mongoose.model('Bank', bankSchema);
export default Bank;
