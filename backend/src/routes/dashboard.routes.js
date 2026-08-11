import express from 'express';
import { getDonorDashboard, getTeamLeaderDashboard, getHeadDashboard } from '../controllers/dashboard.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { restrictTo } from '../middleware/rbac.middleware.js';

const router = express.Router();

router.use(protect);

router.get('/donor', restrictTo('donor', 'team_leader', 'team_leader_head'), getDonorDashboard);
router.get('/team-leader', restrictTo('team_leader', 'team_leader_head'), getTeamLeaderDashboard);
router.get('/head', restrictTo('team_leader_head'), getHeadDashboard);

export default router;
