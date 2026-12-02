const express = require('express');
const router = express.Router();
const {
  loginAdmin,
  loginDeliveryBoy,
  loginStaff,
  getMe,
  updateProfile,
  changeAdminPassword,
} = require('../controllers/authController');
const { protect, adminOnly } = require('../middleware/auth');

router.post('/admin/login', loginAdmin);
router.post('/delivery-boy/login', loginDeliveryBoy);
router.post('/staff/login', loginStaff);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/admin/change-password', protect, adminOnly, changeAdminPassword);

module.exports = router;
