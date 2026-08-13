import express from 'express';
import { extractDonorDoc, extractReceipt } from '../controllers/ai.controller.js';
import { handleAdminChat } from '../controllers/chat.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { restrictTo } from '../middleware/rbac.middleware.js';
import upload from '../middleware/upload.middleware.js';

const router = express.Router();

// Only protected users can call AI endpoints
router.use(protect);

// AI Document extraction — team_leader and team_leader_head only (Part D restriction)
router.post(
  '/extract-donor-doc',
  restrictTo('team_leader', 'team_leader_head'),
  upload.single('document'),
  extractDonorDoc
);

// AI Receipt extraction for MR No. matching — team_leader_head only (Phase 2)
router.post(
  '/extract-receipt',
  restrictTo('team_leader_head'),
  upload.single('receipt'),
  extractReceipt
);

// Admin AI Chat — team_leader_head only (Part E)
router.post(
  '/chat',
  restrictTo('team_leader_head'),
  handleAdminChat
);

export default router;
