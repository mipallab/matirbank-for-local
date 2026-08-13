import mongoose from 'mongoose';

const denominationSchema = new mongoose.Schema({
  count: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
}, { _id: false });

const collectionSchema = new mongoose.Schema(
  {
    bankId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bank',
      required: true,
    },
    bankCode: {
      type: String,
      default: null, // Denormalized from Bank for fast display
    },
    collectionDate: {
      type: Date,
      default: Date.now,
    },
    denominations: {
      coin:  { type: denominationSchema, default: () => ({}) },
      tk5:   { type: denominationSchema, default: () => ({}) },
      tk10:  { type: denominationSchema, default: () => ({}) },
      tk20:  { type: denominationSchema, default: () => ({}) },
      tk50:  { type: denominationSchema, default: () => ({}) },
      tk100: { type: denominationSchema, default: () => ({}) },
      tk500: { type: denominationSchema, default: () => ({}) },
      tk1000:{ type: denominationSchema, default: () => ({}) },
    },
    tornNoteAmount: {
      type: Number,
      default: 0,
    },
    invalidNoteAmount: {
      type: Number,
      default: 0,
    },
    grandTotal: {
      type: Number,
      default: 0,
    },

    // --- Approval Chain Fields ---
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true, // The donor (or TL/admin acting on behalf) who entered the denomination counts
    },
    status: {
      type: String,
      enum: [
        'pending_tl_approval',
        'rejected_by_tl',
        'approved_by_tl',
        'pending_admin_settlement',
        'settled_with_admin',
      ],
      default: 'pending_tl_approval',
    },
    tlReviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    tlReviewedAt: {
      type: Date,
      default: null,
    },
    tlRejectionReason: {
      type: String,
      default: null,
    },

    // --- Handover Fields ---
    handoverRequestedAt: {
      type: Date,
      default: null,
    },
    handoverAcceptedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    handoverAcceptedAt: {
      type: Date,
      default: null,
    },

    // --- Edit Lock: prevents TL from approving while donor is editing ---
    isBeingEdited: {
      type: Boolean,
      default: false,
    },
    editingStartedAt: {
      type: Date,
      default: null,
    },

    // --- Phase 2: Settlement Fields (schema added now to avoid second migration) ---
    donorSettlementDeadline: {
      type: Date,
      default: null, // Set to (tlReviewedAt + SETTLEMENT_DEADLINE_DAYS) on TL approval
    },
    mrNumber: {
      type: String,
      default: null, // Set once admin finalizes settlement
    },
    mrApprovedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    mrApprovedAt: {
      type: Date,
      default: null,
    },

    // --- Phase 2: Reminder idempotency timestamps ---
    lastTLHandoverReminderAt: {
      type: Date,
      default: null,
    },
    lastSettlementReminderAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Unique partial filter index: uniqueness only enforced when mrNumber is a non-null string
collectionSchema.index(
  { mrNumber: 1 },
  { unique: true, partialFilterExpression: { mrNumber: { $type: "string" } } }
);

// Pre-save hook to calculate individual totals and grandTotal
// grandTotal is always server-computed, never trust client value
collectionSchema.pre('save', function (next) {
  const dens = this.denominations;
  
  // Calculate totals for fixed denominations
  dens.tk5.total = (dens.tk5.count || 0) * 5;
  dens.tk10.total = (dens.tk10.count || 0) * 10;
  dens.tk20.total = (dens.tk20.count || 0) * 20;
  dens.tk50.total = (dens.tk50.count || 0) * 50;
  dens.tk100.total = (dens.tk100.count || 0) * 100;
  dens.tk500.total = (dens.tk500.count || 0) * 500;
  dens.tk1000.total = (dens.tk1000.count || 0) * 1000;
  
  // For coin, if total is not provided or 0, default to count * 1
  // Otherwise, retain client-sent total since coins can have mixed denominations (1, 2, 5 taka)
  if (!dens.coin.total || dens.coin.total === 0) {
    dens.coin.total = (dens.coin.count || 0) * 1;
  }

  // Compute grandTotal
  const sumOfDenominations = 
    (dens.coin.total || 0) +
    (dens.tk5.total || 0) +
    (dens.tk10.total || 0) +
    (dens.tk20.total || 0) +
    (dens.tk50.total || 0) +
    (dens.tk100.total || 0) +
    (dens.tk500.total || 0) +
    (dens.tk1000.total || 0);

  this.grandTotal = sumOfDenominations + (this.tornNoteAmount || 0) + (this.invalidNoteAmount || 0);
  next();
});

const Collection = mongoose.model('Collection', collectionSchema);
export default Collection;
