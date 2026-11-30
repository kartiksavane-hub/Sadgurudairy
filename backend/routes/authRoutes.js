const express = require('express');
const router = express.Router();
const { loginAdmin, loginDeliveryBoy, loginStaff, getMe, updateProfile } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/admin/login', loginAdmin);
router.post('/delivery-boy/login', loginDeliveryBoy);
router.post('/staff/login', loginStaff);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);

module.exports = router;
