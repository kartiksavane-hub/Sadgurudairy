const express = require('express');
const router = express.Router();
const { protect, adminOnly } = require('../middleware/auth');
const {
  getAuthUrl,
  oauthCallback,
  getStatus,
  disconnect,
  manualBackupSheet,
  manualDailyBackup,
} = require('../controllers/gdriveController');

// Public OAuth callback (no auth — Google redirects here)
router.get('/oauth/callback', oauthCallback);

// Admin only - Drive management
router.get('/auth-url',       protect, adminOnly, getAuthUrl);
router.get('/status',         protect, getStatus);
router.post('/disconnect',    protect, adminOnly, disconnect);
router.post('/backup/:registerType', protect, manualBackupSheet);
router.post('/backup-daily',  protect, adminOnly, manualDailyBackup);

module.exports = router;
