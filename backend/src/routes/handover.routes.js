import express from 'express';
import {
  getTLLedger,
  submitHandoverRequest,
  getAdminHandoverRequests,
  acceptHandoverBatch,
} from '../controllers/handover.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { restrictTo } from '../middleware/rbac.middleware.js';

// --- Team Leader routes ---
const tlRouter = express.Router();
tlRouter.use(protect);
tlRouter.use(restrictTo('team_leader', 'team_leader_head'));

tlRouter.get('/ledger', getTLLedger);
tlRouter.post('/handover-request', submitHandoverRequest);

// --- Admin routes ---
const adminRouter = express.Router();
adminRouter.use(protect);
adminRouter.use(restrictTo('team_leader_head'));

adminRouter.get('/handover-requests', getAdminHandoverRequests);
adminRouter.patch('/handover-requests/:teamLeaderId/accept', acceptHandoverBatch);

export { tlRouter, adminRouter };
