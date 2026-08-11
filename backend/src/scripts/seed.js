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
    console.log('[SEED] Connected. Cleaning collections...');

    // Clear existing data
    await User.deleteMany({});
    await Bank.deleteMany({});
    await Collection.deleteMany({});
    await Notification.deleteMany({});

    console.log('[SEED] Creating Users...');
    
    // 1. Create Admin
    const admin = await User.create({
      name: 'Monoharadi Admin Head',
      email: 'admin@matirbank.org',
      phone: '+8801700000000',
      passwordHash: 'AdminPass123!',
      role: 'team_leader_head',
      teamLeaderId: null,
    });

    // 2. Create Team Leaders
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

    // 3. Create Donors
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
    });

    console.log('[SEED] Creating Banks...');

    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    const fiveMonthsAgo = new Date();
    fiveMonthsAgo.setMonth(fiveMonthsAgo.getMonth() - 5);

    const nineMonthsAgo = new Date();
    nineMonthsAgo.setMonth(nineMonthsAgo.getMonth() - 9);

    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const fourMonthsAgo = new Date();
    fourMonthsAgo.setMonth(fourMonthsAgo.getMonth() - 4);

    // Bank 1: Kamal Uddin (Active)
    const bank1 = await Bank.create({
      ownerName: donor1.name,
      ownerPhone: donor1.phone,
      ownerEmail: donor1.email,
      managedByTeamLeader: tl1._id,
      assignedDate: oneMonthAgo,
      status: 'active',
      lastCollectionDate: null,
    });

    // Bank 2: Nasrin Akhter (Overdue - 5 months since last collection)
    const bank2 = await Bank.create({
      ownerName: donor2.name,
      ownerPhone: donor2.phone,
      ownerEmail: donor2.email,
      managedByTeamLeader: tl1._id,
      assignedDate: nineMonthsAgo,
      status: 'overdue',
      lastCollectionDate: fiveMonthsAgo,
    });

    // Bank 3: Rafiqul Islam (Collected recently)
    const bank3 = await Bank.create({
      ownerName: donor3.name,
      ownerPhone: donor3.phone,
      ownerEmail: donor3.email,
      managedByTeamLeader: tl2._id,
      assignedDate: fourMonthsAgo,
      status: 'collected',
      lastCollectionDate: twoDaysAgo,
    });

    // Bank 4: Sultana Razia, referred by Kamal Uddin (Overdue - 5 months since assigned, never collected)
    const bank4 = await Bank.create({
      ownerName: donor4.name,
      ownerPhone: donor4.phone,
      ownerEmail: donor4.email,
      referredBy: donor1._id,
      managedByTeamLeader: tl2._id,
      assignedDate: fiveMonthsAgo,
      status: 'overdue',
      lastCollectionDate: null,
    });

    console.log('[SEED] Creating Collections history...');

    // Collection 1: Nasrin Akhter, 9 months ago (৳980)
    await Collection.create({
      bankId: bank2._id,
      collectionDate: nineMonthsAgo,
      denominations: {
        coin: { count: 30, total: 30 },
        tk5: { count: 10, total: 50 },
        tk10: { count: 20, total: 200 },
        tk20: { count: 10, total: 200 },
        tk50: { count: 10, total: 500 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      collectedBy: tl1._id,
      aiConfidence: 'manual',
    });

    // Collection 2: Nasrin Akhter, 5 months ago (৳1,250)
    await Collection.create({
      bankId: bank2._id,
      collectionDate: fiveMonthsAgo,
      denominations: {
        coin: { count: 50, total: 50 },
        tk5: { count: 20, total: 100 },
        tk10: { count: 30, total: 300 },
        tk20: { count: 15, total: 300 },
        tk50: { count: 10, total: 500 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      collectedBy: tl1._id,
      aiConfidence: 'manual',
    });

    // Collection 3: Rafiqul Islam, 4 months ago (৳1,800)
    await Collection.create({
      bankId: bank3._id,
      collectionDate: fourMonthsAgo,
      denominations: {
        coin: { count: 100, total: 100 },
        tk10: { count: 20, total: 200 },
        tk50: { count: 10, total: 500 },
        tk100: { count: 10, total: 1000 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      collectedBy: tl2._id,
      aiConfidence: 'manual',
    });

    // Collection 4: Rafiqul Islam, 2 days ago (৳2,450)
    await Collection.create({
      bankId: bank3._id,
      collectionDate: twoDaysAgo,
      denominations: {
        coin: { count: 50, total: 50 },
        tk10: { count: 40, total: 400 },
        tk50: { count: 20, total: 1000 },
        tk100: { count: 10, total: 1000 },
      },
      tornNoteAmount: 0,
      invalidNoteAmount: 0,
      collectedBy: tl2._id,
      aiConfidence: 'high',
      sourceImageUrl: 'https://res.cloudinary.com/demo/image/upload/v1570975200/sample.jpg',
    });

    console.log('[SEED] Database populated with seed data successfully.');
    console.log('[SEED] Accounts available:');
    console.log(' - Admin Head: admin@matirbank.org (AdminPass123!)');
    console.log(' - Team Leader 1: leader1@matirbank.org (Password123!)');
    console.log(' - Team Leader 2: leader2@matirbank.org (Password123!)');
    console.log(' - Donors 1-4: donor[1-4]@matirbank.org (Password123!)');

    await mongoose.connection.close();
    console.log('[SEED] Database connection closed.');
    process.exit(0);
  } catch (error) {
    console.error('[SEED] Error during seeding:', error);
    process.exit(1);
  }
};

seedData();
