import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { restrictTo } from '../middleware/rbac.middleware.js';
import {
  getAdminSettlementView,
  getTeamLeaderSettlementView,
  settleSingleMR,
  bulkSettleMR,
} from '../controllers/settlement.controller.js';

const router = express.Router();

router.use(protect);

// Admin endpoints
router.get('/admin', restrictTo('team_leader_head'), getAdminSettlementView);
router.patch('/:id/single', restrictTo('team_leader_head'), settleSingleMR);
router.post('/bulk', restrictTo('team_leader_head'), bulkSettleMR);

// Team Leader endpoint
router.get('/team-leader', restrictTo('team_leader', 'team_leader_head'), getTeamLeaderSettlementView);

export default router;
