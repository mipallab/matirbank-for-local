import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    bankId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bank',
      default: null, // Nullable — some notifications are collection-level, not bank-level
    },
    collectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Collection',
      default: null, // Link notifications to specific collections for reminder types
    },
    recipientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    channel: {
      type: String,
      enum: ['email', 'push'],
      required: true,
    },
    reminderType: {
      type: String,
      enum: ['bank_overdue', 'tl_handover', 'admin_settlement', 'settlement_confirmed', 'referral'],
      default: null, // Categorize notification type
    },
    message: {
      type: String,
      required: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['sent', 'failed'],
      default: 'sent',
    },
  },
  {
    timestamps: { createdAt: 'sentAt', updatedAt: false }, // sentAt is equivalent to createdAt
  }
);

const Notification = mongoose.model('Notification', notificationSchema);
export default Notification;
