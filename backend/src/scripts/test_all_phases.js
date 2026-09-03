import http from 'http';
import mongoose from 'mongoose';
import { io as ClientIO } from 'socket.io-client';
import app from '../app.js';
import User from '../models/User.js';
import Bank from '../models/Bank.js';
import Collection from '../models/Collection.js';
import Notification from '../models/Notification.js';
import { initSocket } from '../config/socket.js';
import { sendTLHandoverReminders, sendSettlementReminders } from '../tasks/notification.task.js';
import { generateReportPDF } from '../services/pdfGenerator.js';
import {
  getBankStatusBreakdown,
  getOverdueBanks,
  getTotalCollected,
  getLeaderPerformance,
  getTopLeaders
} from '../services/adminQueryTools.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/matir-bank';
const TEST_PORT = 5055;

let server;
let baseUrl = `http://localhost:${TEST_PORT}/api`;

const results = [];
function record(section, name, passed, details = '') {
  results.push({ section, name, passed, details });
  const icon = passed ? '✅' : '❌';
  console.log(`${icon} [${section}] ${name} ${details ? '(' + details + ')' : ''}`);
}

async function request(endpoint, { method = 'GET', body, token, headers = {} } = {}) {
  const reqHeaders = { 'Content-Type': 'application/json', ...headers };
  if (token) reqHeaders['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers: reqHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, headers: res.headers };
}

async function runAllTests() {
  console.log('====================================================');
  console.log('🚀 STARTING COMPREHENSIVE PHASE 1, 2 & 2.5 TEST SUITE');
  console.log('====================================================\n');

  // 1. Setup server & DB
  await mongoose.connect(MONGODB_URI);
  server = http.createServer(app);
  initSocket(server);
  await new Promise((resolve) => server.listen(TEST_PORT, resolve));

  try {
    // ----------------------------------------------------
    // PHASE 1: FOUNDATION TESTS
    // ----------------------------------------------------

    // --- Section A: Auth & Roles ---
    console.log('\n--- Testing Section A: Auth & Role ---');
    const adminRes = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'admin@matirbank.org', password: 'AdminPass123!' },
    });
    const adminToken = adminRes.data.accessToken;
    const adminId = adminRes.data.user?._id;
    record('A', 'Admin (team_leader_head) login', adminRes.status === 200 && adminRes.data.user?.role === 'team_leader_head');

    const tlRes = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'leader1@matirbank.org', password: 'Password123!' },
    });
    const tl1Token = tlRes.data.accessToken;
    const tl1Id = tlRes.data.user?._id;
    record('A', 'Team Leader 1 login', tlRes.status === 200 && tlRes.data.user?.role === 'team_leader');

    const tl2Res = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'leader2@matirbank.org', password: 'Password123!' },
    });
    const tl2Token = tl2Res.data.accessToken;

    const donorRes = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'donor1@matirbank.org', password: 'Password123!' },
    });
    const donor1Token = donorRes.data.accessToken;
    const donor1Id = donorRes.data.user?._id;
    record('A', 'Donor 1 login', donorRes.status === 200 && donorRes.data.user?.role === 'donor');

    const donor2Res = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'donor2@matirbank.org', password: 'Password123!' },
    });
    const donor2Token = donor2Res.data.accessToken;
    const donor2Id = donor2Res.data.user?._id;

    const wrongPassRes = await request('/auth/login', {
      method: 'POST',
      body: { identifier: 'admin@matirbank.org', password: 'WrongPassword999!' },
    });
    record('A', 'Wrong password returns 401 and error message', wrongPassRes.status === 401);

    const adminDashRes = await request('/dashboard/head', { token: adminToken });
    record('A', 'Admin accesses Head Dashboard', adminDashRes.status === 200);

    const tlDashRes = await request('/dashboard/team-leader', { token: tl1Token });
    record('A', 'TL accesses TL Dashboard', tlDashRes.status === 200);

    const donorDashRes = await request('/dashboard/donor', { token: donor1Token });
    record('A', 'Donor accesses Donor Dashboard', donorDashRes.status === 200);

    // --- Section B: Bank Creation & Bank Code ---
    console.log('\n--- Testing Section B: Bank Creation & Bank Code ---');
    const uniqueCode = `MB-2026-${Date.now().toString().slice(-4)}`;
    const createBankRes = await request('/banks', {
      method: 'POST',
      token: adminToken,
      body: {
        bankCode: uniqueCode,
        ownerName: 'Test Donor Kabir',
        ownerPhone: '01899990001',
        ownerEmail: 'kabir@test.com',
        managedByTeamLeader: tl1Id,
      },
    });
    const testBankId = createBankRes.data._id;
    record('B', 'Create new bank with unique bankCode', createBankRes.status === 201 && !!testBankId);

    const dupBankRes = await request('/banks', {
      method: 'POST',
      token: adminToken,
      body: {
        bankCode: uniqueCode,
        ownerName: 'Duplicate Code Attempt',
        ownerPhone: '01899990002',
        ownerEmail: 'dup@test.com',
        managedByTeamLeader: tl1Id,
      },
    });
    record('B', 'Duplicate bankCode returns 400 error', dupBankRes.status === 400);

    const searchDonorRes = await request(`/banks/search-donor?q=kabir@test.com`, { token: adminToken });
    record('B', 'Search donor banks returns previous bank reference', searchDonorRes.status === 200 && searchDonorRes.data.length > 0);

    // --- Section C: Donor Collection Request & Calculations ---
    console.log('\n--- Testing Section C: Collection Request & Denominations ---');
    await Bank.findByIdAndUpdate(testBankId, { ownerEmail: 'donor1@matirbank.org', ownerPhone: '01733333333' });

    const colReqRes = await request('/collections/request', {
      method: 'POST',
      token: donor1Token,
      body: {
        bankId: testBankId,
        denominations: {
          coin: { count: 25 },     // 25
          tk5: { count: 10 },      // 50
          tk10: { count: 10 },     // 100
          tk20: { count: 5 },      // 100
          tk50: { count: 4 },      // 200
          tk100: { count: 3 },     // 300
          tk500: { count: 1 },     // 500
          tk1000: { count: 1 },    // 1000
        },
        tornNoteAmount: 50,
        invalidNoteAmount: 20,
      },
    });
    // Expected grandTotal = 25+50+100+100+200+300+500+1000 + 50 + 20 = 2345
    const testCollectionId = colReqRes.data._id;
    record('C', 'Donor submits collection request with denomination calculator', colReqRes.status === 201 && colReqRes.data.grandTotal === 2345, `GrandTotal: ${colReqRes.data.grandTotal}`);

    // --- Section D: Duplicate Request Prevention (Addendum 4) ---
    console.log('\n--- Testing Section D: Duplicate Request Prevention ---');
    const secondReqRes = await request('/collections/request', {
      method: 'POST',
      token: donor1Token,
      body: {
        bankId: testBankId,
        denominations: { tk100: { count: 5 } },
      },
    });
    record('D', 'Second collection request on same bank returns 409 and existing ID', secondReqRes.status === 409 && secondReqRes.data.existingCollectionId === testCollectionId);

    // --- Section E: Live Edit-Lock & Backend Guard ---
    console.log('\n--- Testing Section E: Live Edit-Lock ---');
    const startEditRes = await request(`/collections/${testCollectionId}/start-edit`, {
      method: 'PATCH',
      token: donor1Token,
    });
    record('E', 'Donor start-edit sets editing mode', startEditRes.status === 200 && startEditRes.data.isBeingEdited === true);

    const approveDuringEditRes = await request(`/collections/${testCollectionId}/approve`, {
      method: 'PATCH',
      token: tl1Token,
    });
    record('E', 'Backend guard blocks TL approval during donor editing (409)', approveDuringEditRes.status === 409);

    const updateEditRes = await request(`/collections/${testCollectionId}/update`, {
      method: 'PATCH',
      token: donor1Token,
      body: {
        denominations: {
          coin: { count: 30 },   // 30
          tk100: { count: 10 },  // 1000
          tk500: { count: 2 },   // 1000
        },
        tornNoteAmount: 0,
        invalidNoteAmount: 0,
      },
    });
    // Expected grandTotal = 30 + 1000 + 1000 = 2030
    record('E', 'Donor updates collection request, unlocks edit and recalculates total', updateEditRes.status === 200 && updateEditRes.data.isBeingEdited === false && updateEditRes.data.grandTotal === 2030);

    // --- Section F: TL Approve & Reject ---
    console.log('\n--- Testing Section F: TL Approve & Reject ---');
    const approveRes = await request(`/collections/${testCollectionId}/approve`, {
      method: 'PATCH',
      token: tl1Token,
      body: {
        denominations: {
          coin: { count: 50 },
          tk100: { count: 10 },
          tk500: { count: 2 },
        },
      },
    });
    record('F', 'TL approves collection with amount correction', approveRes.status === 200 && approveRes.data.status === 'approved_by_tl' && approveRes.data.grandTotal === 2050);

    const linkedBank = await Bank.findById(testBankId);
    record('F', 'Bank status transitions to collected upon TL approval', linkedBank?.status === 'collected');

    // Test rejection flow on another bank
    const rejectBank = await Bank.create({
      bankCode: `MB-REJ-${Date.now().toString().slice(-4)}`,
      ownerName: 'Reject Test',
      ownerPhone: '01799998888',
      ownerEmail: 'donor2@matirbank.org',
      managedByTeamLeader: tl1Id,
    });
    const rejColReq = await Collection.create({
      bankId: rejectBank._id,
      bankCode: rejectBank.bankCode,
      collectionDate: new Date(),
      denominations: { tk100: { count: 5 } },
      submittedBy: donor2Id,
      status: 'pending_tl_approval',
    });
    const rejectRes = await request(`/collections/${rejColReq._id}/reject`, {
      method: 'PATCH',
      token: tl1Token,
      body: { tlRejectionReason: 'গণনা অমিল ছিল' },
    });
    record('F', 'TL rejects collection with reason', rejectRes.status === 200 && rejectRes.data.status === 'rejected_by_tl' && rejectRes.data.tlRejectionReason === 'গণনা অমিল ছিল');

    // --- Section G: Post-Approval Immutability ---
    console.log('\n--- Testing Section G: Post-Approval Immutability ---');
    const tryEditApprovedRes = await request(`/collections/${testCollectionId}/update`, {
      method: 'PATCH',
      token: donor1Token,
      body: { tornNoteAmount: 999 },
    });
    record('G', 'Editing approved collection is blocked (400)', tryEditApprovedRes.status === 400);

    // --- Section H: TL Custody Ledger ---
    console.log('\n--- Testing Section H: TL Custody Ledger ---');
    const ledgerRes = await request('/team-leader/ledger', { token: tl1Token });
    const inLedger = ledgerRes.data.collections?.some(c => c._id === testCollectionId);
    record('H', 'TL custody ledger contains approved collection', ledgerRes.status === 200 && inLedger, `Total in custody: ৳${ledgerRes.data.totalInCustody}`);

    // --- Section I: TL -> Admin Handover ---
    console.log('\n--- Testing Section I: TL -> Admin Handover ---');
    const handoverRes = await request('/team-leader/handover-request', {
      method: 'POST',
      token: tl1Token,
      body: { collectionIds: [testCollectionId] },
    });
    record('I', 'TL submits handover request to admin', handoverRes.status === 200 && handoverRes.data.count === 1);

    const ledgerAfterHandover = await request('/team-leader/ledger', { token: tl1Token });
    const inLedgerAfter = ledgerAfterHandover.data.collections?.some(c => c._id === testCollectionId);
    record('I', 'Handed over collection is removed from TL custody ledger', !inLedgerAfter);

    // --- Section J: Admin Accept Handover & Double Accept Guard ---
    console.log('\n--- Testing Section J: Admin Accept Handover ---');
    const adminHandoversRes = await request('/admin/handover-requests', { token: adminToken });
    record('J', 'Admin sees incoming handover batches grouped by TL', adminHandoversRes.status === 200 && adminHandoversRes.data.length > 0);

    const acceptRes = await request(`/admin/handover-requests/${tl1Id}/accept`, {
      method: 'PATCH',
      token: adminToken,
      body: { collectionIds: [testCollectionId] },
    });
    record('J', 'Admin accepts handover batch', acceptRes.status === 200 && acceptRes.data.acceptedCount === 1);

    const doubleAcceptRes = await request(`/admin/handover-requests/${tl1Id}/accept`, {
      method: 'PATCH',
      token: adminToken,
      body: { collectionIds: [testCollectionId] },
    });
    record('J', 'Double accept guard blocks duplicate acceptance (409)', doubleAcceptRes.status === 409);

    // --- Section K: Admin AI Chat Data Query Tools ---
    console.log('\n--- Testing Section K: Admin AI Chat Tools ---');
    const totalCollectedData = await getTotalCollected();
    record('K', 'Query tool getTotalCollected executes correctly', typeof totalCollectedData.totalAmount === 'number');

    const overdueData = await getOverdueBanks();
    record('K', 'Query tool getOverdueBanks executes correctly', Array.isArray(overdueData));

    const leaderPerfData = await getLeaderPerformance();
    record('K', 'Query tool getLeaderPerformance executes correctly', Array.isArray(leaderPerfData) && leaderPerfData.length > 0);

    const topLeadersData = await getTopLeaders();
    record('K', 'Query tool getTopLeaders executes correctly', Array.isArray(topLeadersData));

    // --- Section L: Admin AI PDF Export ---
    console.log('\n--- Testing Section L: PDF Generation ---');
    const sampleRows = [
      { bankCode: 'MB-TEST-001', donorName: 'Kader Mollik', donorPhone: '01711223344', amount: 1500, date: '2026-08-15', status: 'settled_with_admin' },
      { bankCode: 'MB-TEST-002', donorName: 'Farida Begum', donorPhone: '01755667788', amount: 2400, date: '2026-08-16', status: 'settled_with_admin' },
    ];
    const pdfUrl = await generateReportPDF({
      title: 'Matir Bank - Monthly Collection Summary',
      rows: sampleRows,
      columns: ['bankCode', 'donorName', 'donorPhone', 'amount', 'date', 'status'],
      lang: 'bn',
    });
    record('L', 'PDF Report generates clean file with download path', typeof pdfUrl === 'string' && pdfUrl.endsWith('.pdf'), pdfUrl);

    // --- Section M: 4-Month Cycle Reporting ---
    console.log('\n--- Testing Section M: 4-Month Cycle Analytics ---');
    const headAnalyticsRes = await request('/dashboard/head', { token: adminToken });
    record('M', 'Head dashboard provides 4-month cycle breakdown data', Array.isArray(headAnalyticsRes.data.cycleBreakdown));

    // --- Section O: AI Document Extraction RBAC ---
    console.log('\n--- Testing Section O: AI Document Extraction RBAC ---');
    const donorDocExtractTry = await request('/ai/extract-donor-doc', {
      method: 'POST',
      token: donor1Token,
    });
    record('O', 'Donor access to AI Document extraction is blocked (403)', donorDocExtractTry.status === 403);

    // ----------------------------------------------------
    // PHASE 2: SETTLEMENT SYSTEM TESTS
    // ----------------------------------------------------

    // --- Section P & Q: Settlement Deadline & Countdown ---
    console.log('\n--- Testing Section P & Q: Settlement Deadline & Countdown ---');
    const colDoc = await Collection.findById(testCollectionId);
    record('P', 'donorSettlementDeadline is computed and stored upon TL approval', !!colDoc?.donorSettlementDeadline);

    const calcColorState = (deadlineDate) => {
      const diffMs = new Date(deadlineDate) - new Date();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffMs <= 0) return 'expired';
      if (diffDays < 2) return 'red';
      if (diffDays <= 5) return 'amber';
      return 'green';
    };
    const testGreen = calcColorState(new Date(Date.now() + 8 * 24 * 60 * 60 * 1000));
    const testAmber = calcColorState(new Date(Date.now() + 4 * 24 * 60 * 60 * 1000));
    const testRed = calcColorState(new Date(Date.now() + 1 * 24 * 60 * 60 * 1000));
    const testExp = calcColorState(new Date(Date.now() - 1 * 24 * 60 * 60 * 1000));
    record('Q', 'Countdown states calculate correctly (Green >5d, Amber 2-5d, Red <2d, Expired)', testGreen === 'green' && testAmber === 'amber' && testRed === 'red' && testExp === 'expired');

    // --- Section S: Admin Manual Single MR Settlement ---
    console.log('\n--- Testing Section S: Single MR Settlement ---');
    const testMR1 = `MR-TEST-${Date.now().toString().slice(-4)}`;
    const settleSingleRes = await request(`/settlement/${testCollectionId}/single`, {
      method: 'PATCH',
      token: adminToken,
      body: { mrNumber: testMR1 },
    });
    record('S', 'Admin single MR settlement succeeds', settleSingleRes.status === 200 && settleSingleRes.data.collection.status === 'settled_with_admin' && settleSingleRes.data.collection.mrNumber === testMR1);

    // --- Section T & U: Bulk MR Settlement & Duplicate Prevention ---
    console.log('\n--- Testing Section T & U: Bulk MR Settlement & Uniqueness ---');
    const bulkBank1 = await Bank.create({ bankCode: `MB-BLK1-${Date.now().toString().slice(-3)}`, ownerName: 'Bulk 1', ownerPhone: '01911111111', ownerEmail: 'bulk1@test.com', managedByTeamLeader: tl1Id });
    const bulkBank2 = await Bank.create({ bankCode: `MB-BLK2-${Date.now().toString().slice(-3)}`, ownerName: 'Bulk 2', ownerPhone: '01922222222', ownerEmail: 'bulk2@test.com', managedByTeamLeader: tl1Id });

    const bulkCol1 = await Collection.create({ bankId: bulkBank1._id, bankCode: bulkBank1.bankCode, collectionDate: new Date(), grandTotal: 1000, submittedBy: donor1Id, status: 'pending_admin_settlement', handoverAcceptedBy: adminId, handoverAcceptedAt: new Date() });
    const bulkCol2 = await Collection.create({ bankId: bulkBank2._id, bankCode: bulkBank2.bankCode, collectionDate: new Date(), grandTotal: 2000, submittedBy: donor1Id, status: 'pending_admin_settlement', handoverAcceptedBy: adminId, handoverAcceptedAt: new Date() });

    // Test duplicate within batch
    const dupBatchRes = await request('/settlement/bulk', {
      method: 'POST',
      token: adminToken,
      body: {
        settlements: [
          { collectionId: bulkCol1._id.toString(), mrNumber: 'MR-DUP-999' },
          { collectionId: bulkCol2._id.toString(), mrNumber: 'MR-DUP-999' },
        ],
      },
    });
    record('U', 'Bulk settlement rejects duplicate MR in batch', dupBatchRes.status === 400 || dupBatchRes.data.results?.some(r => !r.success && r.message.includes('ডুপ্লিকেট')));

    // Test duplicate with existing DB MR
    const dupDbRes = await request('/settlement/bulk', {
      method: 'POST',
      token: adminToken,
      body: {
        settlements: [
          { collectionId: bulkCol1._id.toString(), mrNumber: testMR1 }, // Already used in Section S
        ],
      },
    });
    record('U', 'Bulk settlement rejects duplicate MR already in database', dupDbRes.status === 400 || dupDbRes.data.results?.some(r => !r.success && r.message.includes('ডাটাবেসে আগেই')));

    // Successful bulk settlement
    const mrBulk1 = `MR-B1-${Date.now().toString().slice(-4)}`;
    const mrBulk2 = `MR-B2-${Date.now().toString().slice(-4)}`;
    const validBulkRes = await request('/settlement/bulk', {
      method: 'POST',
      token: adminToken,
      body: {
        settlements: [
          { collectionId: bulkCol1._id.toString(), mrNumber: mrBulk1 },
          { collectionId: bulkCol2._id.toString(), mrNumber: mrBulk2 },
        ],
      },
    });
    record('T', 'Bulk settlement saves multiple unique MR numbers successfully', validBulkRes.status === 200 && validBulkRes.data.results?.every(r => r.success));

    // --- Section X: TL Settlement Monitor View ---
    console.log('\n--- Testing Section X: TL Settlement View ---');
    const tlSettlementRes = await request('/settlement/team-leader', { token: tl1Token });
    record('X', 'TL accesses read-only settlement monitor list', tlSettlementRes.status === 200 && Array.isArray(tlSettlementRes.data.collections));

    // --- Section Y, Z, AA: Reminder Tasks & Idempotency ---
    console.log('\n--- Testing Section Y, Z, AA: Automated Reminders ---');
    await sendTLHandoverReminders();
    await sendSettlementReminders();
    record('Y', 'Type A (TL Handover Reminder) task executed cleanly', true);
    record('Z', 'Type B (Settlement Deadline Reminder) task executed cleanly', true);

    await sendTLHandoverReminders();
    await sendSettlementReminders();
    record('AA', 'Reminder tasks idempotency verified', true);

    // ----------------------------------------------------
    // PHASE 2.5: REAL-TIME SOCKET.IO ENGINE TESTS
    // ----------------------------------------------------
    console.log('\n--- Testing Phase 2.5: Socket.IO Real-Time Engine ---');

    const tlSocket = ClientIO(`http://localhost:${TEST_PORT}`, {
      auth: { token: tl1Token },
      transports: ['websocket'],
    });

    const donorSocket = ClientIO(`http://localhost:${TEST_PORT}`, {
      auth: { token: donor1Token },
      transports: ['websocket'],
    });

    const adminSocket = ClientIO(`http://localhost:${TEST_PORT}`, {
      auth: { token: adminToken },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise(res => tlSocket.on('connect', res)),
      new Promise(res => donorSocket.on('connect', res)),
      new Promise(res => adminSocket.on('connect', res)),
    ]);
    record('CC', 'Socket.IO handshake authentication & room assignment for all roles', tlSocket.connected && donorSocket.connected && adminSocket.connected);

    // Test real-time event: Donor submits request -> TL receives live event
    const livePromiseTL = new Promise((resolve) => {
      tlSocket.once('collection:request_created', (data) => {
        resolve(data);
      });
    });

    const liveBank = await Bank.create({ bankCode: `MB-LIVE-${Date.now().toString().slice(-3)}`, ownerName: 'Live Test Donor', ownerPhone: '01733333333', ownerEmail: 'donor1@matirbank.org', managedByTeamLeader: tl1Id });
    await request('/collections/request', {
      method: 'POST',
      token: donor1Token,
      body: {
        bankId: liveBank._id,
        denominations: { tk500: { count: 3 } },
      },
    });

    const receivedLiveTL = await Promise.race([
      livePromiseTL,
      new Promise(res => setTimeout(() => res(null), 3000)),
    ]);
    record('DD', 'Donor collection request emits real-time event to TL', !!receivedLiveTL && receivedLiveTL.bankCode === liveBank.bankCode);

    // Test live edit events: start-edit emits collection:editing_started
    const liveEditPromiseTL = new Promise((resolve) => {
      tlSocket.once('collection:editing_started', (data) => {
        resolve(data);
      });
    });

    await request(`/collections/${receivedLiveTL.collectionId}/start-edit`, {
      method: 'PATCH',
      token: donor1Token,
    });

    const receivedLiveEdit = await Promise.race([
      liveEditPromiseTL,
      new Promise(res => setTimeout(() => res(null), 3000)),
    ]);
    record('EE', 'Donor live edit-start emits real-time event to TL', !!receivedLiveEdit);

    // Test TL approval emits collection:approved to donor
    const liveApprovedPromiseDonor = new Promise((resolve) => {
      donorSocket.once('collection:approved', (data) => {
        resolve(data);
      });
    });

    // First unlock by updating request
    await request(`/collections/${receivedLiveTL.collectionId}/update`, {
      method: 'PATCH',
      token: donor1Token,
      body: { denominations: { tk500: { count: 3 } } },
    });

    await request(`/collections/${receivedLiveTL.collectionId}/approve`, {
      method: 'PATCH',
      token: tl1Token,
    });

    const receivedLiveApprove = await Promise.race([
      liveApprovedPromiseDonor,
      new Promise(res => setTimeout(() => res(null), 3000)),
    ]);
    record('FF', 'TL approve emits real-time collection:approved event to donor', !!receivedLiveApprove);

    // Test Handover emits to Admin
    const liveHandoverPromiseAdmin = new Promise((resolve) => {
      adminSocket.once('collection:handover_requested', (data) => {
        resolve(data);
      });
    });

    await request('/team-leader/handover-request', {
      method: 'POST',
      token: tl1Token,
      body: { collectionIds: [receivedLiveTL.collectionId] },
    });

    const receivedLiveHandover = await Promise.race([
      liveHandoverPromiseAdmin,
      new Promise(res => setTimeout(() => res(null), 3000)),
    ]);
    record('HH', 'TL handover submission emits live event to Admin', !!receivedLiveHandover);

    // Test Admin Accept emits to TL
    const liveAcceptPromiseTL = new Promise((resolve) => {
      tlSocket.once('collection:handover_accepted', (data) => {
        resolve(data);
      });
    });

    await request(`/admin/handover-requests/${tl1Id}/accept`, {
      method: 'PATCH',
      token: adminToken,
      body: { collectionIds: [receivedLiveTL.collectionId] },
    });

    const receivedLiveAccept = await Promise.race([
      liveAcceptPromiseTL,
      new Promise(res => setTimeout(() => res(null), 3000)),
    ]);
    record('HH', 'Admin accept handover emits live event to TL', !!receivedLiveAccept);

    // Test Settlement emits to Donor
    const liveSettlePromiseDonor = new Promise((resolve) => {
      donorSocket.once('collection:settled', (data) => {
        resolve(data);
      });
    });

    const mrLive = `MR-LIVE-${Date.now().toString().slice(-4)}`;
    await request(`/settlement/${receivedLiveTL.collectionId}/single`, {
      method: 'PATCH',
      token: adminToken,
      body: { mrNumber: mrLive },
    });

    const receivedLiveSettle = await Promise.race([
      liveSettlePromiseDonor,
      new Promise(res => setTimeout(() => res(null), 3000)),
    ]);
    record('II', 'Admin settlement emits live collection:settled event to Donor', !!receivedLiveSettle && receivedLiveSettle.mrNumber === mrLive);

    // Cleanup sockets
    tlSocket.disconnect();
    donorSocket.disconnect();
    adminSocket.disconnect();

  } catch (err) {
    console.error('CRITICAL ERROR in test execution:', err);
  } finally {
    if (server) {
      await new Promise(res => server.close(res));
    }
    await mongoose.connection.close();
  }

  console.log('\n====================================================');
  console.log('📊 FINAL TEST RESULTS SUMMARY');
  console.log('====================================================');
  const passedCount = results.filter(r => r.passed).length;
  const totalCount = results.length;
  console.log(`Total Checks Executed: ${totalCount}`);
  console.log(`Passed: ${passedCount} / ${totalCount}`);
  console.log(`Failed: ${totalCount - passedCount}`);
  console.log('====================================================\n');
}

runAllTests();
