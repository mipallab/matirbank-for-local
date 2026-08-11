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
    sourceImageUrl: {
      type: String,
      default: null, // Nullable Cloudinary URL
    },
    aiConfidence: {
      type: String,
      enum: ['high', 'medium', 'low', 'manual'],
      default: 'manual',
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Only need createdAt for collections
  }
);

// Pre-save hook to calculate individual totals and grandTotal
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
  
  // For coin, if total is not provided or 0, default to count * 1 (standard coin value representation)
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
