import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Bank from '../models/Bank.js';
import Collection from '../models/Collection.js';
import Notification from '../models/Notification.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/matir-bank';

const seedData = async () => {
  try {
    console.log('[SEED] Connecting to database...');
    await mongoose.connect(MONGODB_URI);
    console.log('[SEED] Connected. Cleaning collections & syncing indexes...');

    // Clear existing data for idempotency
    await User.deleteMany({});
    await Bank.deleteMany({});
    await Collection.deleteMany({});
    await Notification.deleteMany({});

    try {
      await Collection.collection.dropIndexes();
    } catch (e) {
      // ignore if indexes didn't exist
    }
    await Collection.syncIndexes();
    await Bank.syncIndexes();

    console.log('[SEED] Creating Users...');
    
    // 1. Admin
    const admin = await User.create({
      name: 'Monoharadi Admin Head',
      email: 'admin@matirbank.org',
      phone: '+8801700000000',
      passwordHash: 'AdminPass123!',
      role: 'team_leader_head',
      teamLeaderId: null,
    });

    // 2. Team Leaders
    const tl1 = await User.create({
      name: 'Arif Rahman',
      email: 'leader1@matirbank.org',
      phone: '01711111111',
      passwordHash: 'Password123!',
      role: 'team_leader',
      teamLeaderId: null,
    });

    const tl2 = await User.create({
      name: 'Farhana Yasmin',
      email: 'leader2@matirbank.org',
      phone: '01722222222',
      passwordHash: 'Password123!',
      role: 'team_leader',
      teamLeaderId: null,
    });

    // 3. Donors
    const donor1 = await User.create({
      name: 'Kamal Uddin',
      email: 'donor1@matirbank.org',
      phone: '01733333333',
      passwordHash: 'Password123!',
      role: 'donor',
      teamLeaderId: tl1._id,
    });

    const donor2 = await User.create({
      name: 'Nasrin Akhter',
      email: 'donor2@matirbank.org',
      phone: '01744444444',
      passwordHash: 'Password123!',
      role: 'donor',
      teamLeaderId: tl1._id,
    });

    const donor3 = await User.create({
      name: 'Rafiqul Islam',
      email: 'donor3@matirbank.org',
      phone: '01755555555',
      passwordHash: 'Password123!',
      role: 'donor',
      teamLeaderId: tl2._id,
    });

    const donor4 = await User.create({
      name: 'Sultana Razia',
      email: 'donor4@matirbank.org',
      phone: '01766666666',
      passwordHash: 'Password123!',
      role: 'donor',
      teamLeaderId: tl2._id,
      referredBy: donor1._id,
    });

    console.log('[SEED] Creating Banks...');

    const now = new Date();

    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(now.getMonth() - 1);

    const fiveMonthsAgo = new Date();
    fiveMonthsAgo.setMonth(now.getMonth() - 5);

    const nineMonthsAgo = new Date();
    nineMonthsAgo.setMonth(now.getMonth() - 9);

    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(now.getDate() - 2);

    const twelveDaysAgo = new Date();
    twelveDaysAgo.setDate(now.getDate() - 12);

    const fourMonthsAgo = new Date();
    fourMonthsAgo.setMonth(now.getMonth() - 4);

    // Bank 1: Kamal Uddin (Active — fresh request), TL 1
    const bank1 = await Bank.create({
      bankCode: 'MB-2026-0001',
      ownerName: donor1.name,
      ownerPhone: donor1.phone,
      ownerEmail: donor1.email,
      managedByTeamLeader: tl1._id,
      assignedDate: oneMonthAgo,
      status: 'active',
      lastCollectionDate: null,
    });

    // Bank 2: Nasrin Akhter (Approved by TL — awaiting handover), TL 1
    const bank2 = await Bank.create({
      bankCode: 'MB-2026-0002',
      ownerName: donor2.name,
      ownerPhone: donor2.phone,
      ownerEmail: donor2.email,
      managedByTeamLeader: tl1._id,
      assignedDate: nineMonthsAgo,
      status: 'collected',
      lastCollectionDate: twoDaysAgo,
    });

    // Bank 3 Old: Rafiqul Islam (Collected historical)
    const bank3Old = await Bank.create({
      bankCode: 'MB-2025-0003',
      ownerName: donor3.name,
      ownerPhone: donor3.phone,
      ownerEmail: donor3.email,
      managedByTeamLeader: tl2._id,
      assignedDate: nineMonthsAgo,
      status: 'collected',
      lastCollectionDate: fourMonthsAgo,
    });

    // Bank 3 NEW: Rafiqul Islam (Pending Admin Settlement - Within 10 day deadline), TL 2
    const bank3 = await Bank.create({
      bankCode: 'MB-2026-0003',
      ownerName: donor3.name,
      ownerPhone: donor3.phone,
      ownerEmail: donor3.email,
      managedByTeamLeader: tl2._id,
      assignedDate: fourMonthsAgo,
      status: 'collected',
      lastCollectionDate: twoDaysAgo,
      previousBankId: bank3Old._id,
    });

    // Bank 4: Sultana Razia (Overdue, referred by donor1), TL 2
    const bank4 = await Bank.create({
      bankCode: 'MB-2026-0004',
      ownerName: donor4.name,
      ownerPhone: donor4.phone,
      ownerEmail: donor4.email,
      referredBy: donor1._id,
      managedByTeamLeader: tl2._id,
      assignedDate: fiveMonthsAgo,
      status: 'overdue',
      lastCollectionDate: null,
    });

    // Bank 5: Nasrin Akhter Extra Bank (Pending Admin Settlement - EXPIRED 10 day deadline), TL 1
    const bank5 = await Bank.create({
      bankCode: 'MB-2026-0005',
      ownerName: donor2.name,
      ownerPhone: donor2.phone,
      ownerEmail: donor2.email,
      managedByTeamLeader: tl1._id,
      assignedDate: nineMonthsAgo,
      status: 'collected',
      lastCollectionDate: twelveDaysAgo,
    });

    console.log('[SEED] Creating Collections covering all Phase 1 & 2 states...');

    // 1. Pending TL Approval (Donor 1 / Bank 1)
    await Collection.create({
      bankId: bank1._id,
      bankCode: bank1.bankCode,
      collectionDate: now,
      denominations: {
        coin: { count: 20 },
        tk10: { count: 15 },
        tk20: { count: 5 },
        tk50: { count: 8 },
        tk100: { count: 3 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      submittedBy: donor1._id,
      status: 'pending_tl_approval',
    });

    // 2. Rejected by TL (Sultana / Bank 4)
    await Collection.create({
      bankId: bank4._id,
      bankCode: bank4.bankCode,
      collectionDate: now,
      denominations: {
        tk50: { count: 2 },
        tk100: { count: 1 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      submittedBy: donor4._id,
      status: 'rejected_by_tl',
      tlReviewedBy: tl2._id,
      tlReviewedAt: now,
      tlRejectionReason: 'হিসাবে গরমিল আছে, দয়া করে আবার গুনে সাবমিট করুন।',
    });

    // 3. Approved by TL (Nasrin / Bank 2) — In TL custody, ready for Handover
    const twoDaysAgoDeadline = new Date(twoDaysAgo.getTime() + 10 * 24 * 60 * 60 * 1000);
    await Collection.create({
      bankId: bank2._id,
      bankCode: bank2.bankCode,
      collectionDate: twoDaysAgo,
      denominations: {
        coin: { count: 50 },
        tk5: { count: 20 },
        tk10: { count: 30 },
        tk20: { count: 15 },
        tk50: { count: 10 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      submittedBy: donor2._id,
      status: 'approved_by_tl',
      tlReviewedBy: tl1._id,
      tlReviewedAt: twoDaysAgo,
      donorSettlementDeadline: twoDaysAgoDeadline,
    });

    // 4. Pending Admin Settlement (Rafiqul / Bank 3) — Handed over, WITHIN 10-day deadline (8 days remaining)
    await Collection.create({
      bankId: bank3._id,
      bankCode: bank3.bankCode,
      collectionDate: twoDaysAgo,
      denominations: {
        coin: { count: 50 },
        tk10: { count: 40 },
        tk50: { count: 20 },
        tk100: { count: 10 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      submittedBy: donor3._id,
      status: 'pending_admin_settlement',
      tlReviewedBy: tl2._id,
      tlReviewedAt: twoDaysAgo,
      handoverRequestedAt: twoDaysAgo,
      handoverAcceptedBy: admin._id,
      handoverAcceptedAt: twoDaysAgo,
      donorSettlementDeadline: twoDaysAgoDeadline,
    });

    // 5. Pending Admin Settlement (Nasrin / Bank 5) — EXPIRED 10-day deadline (approved 12 days ago)
    const expiredDeadline = new Date(twelveDaysAgo.getTime() + 10 * 24 * 60 * 60 * 1000); // 2 days past deadline
    await Collection.create({
      bankId: bank5._id,
      bankCode: bank5.bankCode,
      collectionDate: twelveDaysAgo,
      denominations: {
        coin: { count: 100 },
        tk50: { count: 20 },
        tk100: { count: 10 },
        tk500: { count: 2 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      submittedBy: donor2._id,
      status: 'pending_admin_settlement',
      tlReviewedBy: tl1._id,
      tlReviewedAt: twelveDaysAgo,
      handoverRequestedAt: twelveDaysAgo,
      handoverAcceptedBy: admin._id,
      handoverAcceptedAt: twelveDaysAgo,
      donorSettlementDeadline: expiredDeadline,
    });

    // 6. Settled with Admin (Rafiqul Old / Bank 3 Old) — Fully completed with MR Number
    await Collection.create({
      bankId: bank3Old._id,
      bankCode: bank3Old.bankCode,
      collectionDate: fourMonthsAgo,
      denominations: {
        coin: { count: 100 },
        tk10: { count: 20 },
        tk50: { count: 10 },
        tk100: { count: 10 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      submittedBy: donor3._id,
      status: 'settled_with_admin',
      tlReviewedBy: tl2._id,
      tlReviewedAt: fourMonthsAgo,
      handoverRequestedAt: fourMonthsAgo,
      handoverAcceptedBy: admin._id,
      handoverAcceptedAt: fourMonthsAgo,
      mrNumber: 'MR-2026-0001',
      mrApprovedBy: admin._id,
      mrApprovedAt: fourMonthsAgo,
    });

    console.log('[SEED] Database populated with comprehensive Phase 1 & 2 test data successfully.');
    console.log('[SEED] Logins available for testing:');
    console.log(' - Admin Head: admin@matirbank.org (AdminPass123!)');
    console.log(' - Team Leader 1: leader1@matirbank.org (Password123!)');
    console.log(' - Team Leader 2: leader2@matirbank.org (Password123!)');
    console.log(' - Donors 1-4: donor[1-4]@matirbank.org (Password123!)');
    console.log('');
    console.log('[SEED] Test Scenarios Available:');
    console.log(' 1. Donor 1 (Kamal): 1 pending_tl_approval collection request ready for TL 1 to approve/reject.');
    console.log(' 2. Donor 4 (Sultana): 1 rejected_by_tl collection request with reason.');
    console.log(' 3. TL 1 (Arif): 1 approved_by_tl collection in custody ready to submit Handover request.');
    console.log(' 4. Admin Head: 1 pending_admin_settlement collection within 10-day deadline.');
    console.log(' 5. Admin Head: 1 pending_admin_settlement collection EXPIRED (>10 days, red countdown & Call TL button active).');
    console.log(' 6. Donor 3 (Rafiqul): 1 settled_with_admin collection showing green badge with MR-2026-0001.');

    await mongoose.connection.close();
    console.log('[SEED] Database connection closed.');
    process.exit(0);
  } catch (error) {
    console.error('[SEED] Error during seeding:', error);
    process.exit(1);
  }
};

seedData();
