import express from 'express';
import { extractMoneyPhoto, extractDonorDoc } from '../controllers/ai.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { restrictTo } from '../middleware/rbac.middleware.js';
import upload from '../middleware/upload.middleware.js';

const router = express.Router();

// Only protected users can call AI endpoints
router.use(protect);
// Restrict to team leaders and head admin who collect banks and input data
router.use(restrictTo('team_leader', 'team_leader_head'));

router.post('/extract-money-photo', upload.single('image'), extractMoneyPhoto);
router.post('/extract-donor-doc', upload.single('document'), extractDonorDoc);

export default router;
