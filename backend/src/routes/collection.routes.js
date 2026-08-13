import express from 'express';
import {
  submitCollectionRequest,
  startEditingCollection,
  updateCollectionRequest,
  approveCollection,
  rejectCollection,
  getPendingCollections,
  getCollectionsByBank,
} from '../controllers/collection.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { restrictTo } from '../middleware/rbac.middleware.js';

const router = express.Router();

router.use(protect);

// Donor (or TL/admin) submits a collection request
router.post('/request', submitCollectionRequest);

// Donor starts editing a pending request (sets isBeingEdited: true)
router.patch('/:id/start-edit', startEditingCollection);

// Donor saves updated denominations (sets isBeingEdited: false)
router.patch('/:id/update', updateCollectionRequest);

// TL (or admin) gets pending requests for their managed banks
router.get('/pending', restrictTo('team_leader', 'team_leader_head'), getPendingCollections);

// TL (or admin) approves a pending collection — with optional corrected denominations
router.patch('/:id/approve', restrictTo('team_leader', 'team_leader_head'), approveCollection);

// TL (or admin) rejects a pending collection — requires rejection reason
router.patch('/:id/reject', restrictTo('team_leader', 'team_leader_head'), rejectCollection);

export default router;
