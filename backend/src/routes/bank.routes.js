import express from 'express';
import { getBanks, getBankById, createBank, updateBank } from '../controllers/bank.controller.js';
import { getCollectionsByBank, createCollection } from '../controllers/collection.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { checkBankAccess, restrictTo } from '../middleware/rbac.middleware.js';

const router = express.Router();

// Helper function to extract bankId from request parameters
const getBankIdParam = (req) => req.params.id;

// All routes are protected by auth token
router.use(protect);

// Bank CRUD
router.get('/', getBanks);
router.post('/', restrictTo('team_leader', 'team_leader_head', 'donor'), createBank);

router.get('/:id', checkBankAccess(getBankIdParam), getBankById);
router.patch('/:id', checkBankAccess(getBankIdParam), updateBank);

// Collections
router.get('/:id/collections', checkBankAccess(getBankIdParam), getCollectionsByBank);
router.post('/:id/collections', checkBankAccess(getBankIdParam), restrictTo('team_leader', 'team_leader_head'), createCollection);

export default router;
