import express from 'express';
import { getUsers, updateUserRole } from '../controllers/user.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { restrictTo } from '../middleware/rbac.middleware.js';

const router = express.Router();

router.use(protect);
router.use(restrictTo('team_leader_head'));

router.get('/', getUsers);
router.patch('/:id/role', updateUserRole);

export default router;
