import express from 'express';
import { getBanks, getBankById, createBank, updateBank, searchDonorBanks } from '../controllers/bank.controller.js';
import { getCollectionsByBank } from '../controllers/collection.controller.js';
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

// Donor bank search for repeat-donor lookup (New Bank form)
router.get('/search-donor', searchDonorBanks);

router.get('/:id', checkBankAccess(getBankIdParam), getBankById);
router.patch('/:id', checkBankAccess(getBankIdParam), updateBank);

// Collections by bank (read only — creation now goes through /api/collections/request)
router.get('/:id/collections', checkBankAccess(getBankIdParam), getCollectionsByBank);

export default router;
