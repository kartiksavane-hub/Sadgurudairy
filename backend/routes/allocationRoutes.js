const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const ac = require('../controllers/allocationController');

router.get('/staff', protect, adminOnly, ac.getAllStaff);
router.post('/staff', protect, adminOnly, ac.createStaff);
router.put('/staff/:userId', protect, adminOnly, ac.updateAllocation);
router.put('/staff/:userId/reset-password', protect, adminOnly, ac.resetStaffPassword);
router.delete('/staff/:userId', protect, adminOnly, ac.deleteStaff);
router.post('/staff/:userId/assign-customers', protect, adminOnly, ac.assignCustomersToStaff);

module.exports = router;
