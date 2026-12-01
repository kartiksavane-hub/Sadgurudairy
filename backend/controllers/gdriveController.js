/**
 * Google Drive Controller - Sadguru Dairy
 * Handles OAuth2 flow, backup status, manual backup triggers
 */

const Settings = require('../models/Settings');
const { getOAuth2Client, backupSheetToDrive, runDailyBackup } = require('../utils/googleDriveService');
const { google } = require('googleapis');

// ─── STEP 1: Get OAuth2 Authorization URL ────────────────────────────────────
exports.getAuthUrl = async (req, res) => {
  try {
    const oauth2Client = getOAuth2Client();
    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/drive.file',
        'https://www.googleapis.com/auth/userinfo.email',
      ],
    });
    res.json({ success: true, authUrl: url });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── STEP 2: OAuth2 Callback (exchanges code → tokens) ───────────────────────
exports.oauthCallback = async (req, res) => {
  try {
    const { code } = req.query;
    if (!code) return res.status(400).send('Missing OAuth code');

    const oauth2Client = getOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Get user email
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const userInfo = await oauth2.userinfo.get();
    const email = userInfo.data.email;

    // Save tokens to Settings
    await Settings.findOneAndUpdate(
      {},
      {
        $set: {
          'googleDrive.tokens': tokens,
          'googleDrive.connectedEmail': email,
          'googleDrive.connectedAt': new Date(),
          'googleDrive.isConnected': true,
        },
      },
      { upsert: true, new: true }
    );

    // Redirect back to primary frontend settings page
    const primaryFrontend = (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    res.redirect(`${primaryFrontend}/settings?gdrive=connected`);
  } catch (err) {
    console.error('OAuth callback error:', err.message);
    const primaryFrontend = (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    res.redirect(`${primaryFrontend}/settings?gdrive=error&msg=${encodeURIComponent(err.message)}`);
  }
};

// ─── STEP 3: Get Drive Connection Status ─────────────────────────────────────
exports.getStatus = async (req, res) => {
  try {
    const settings = await Settings.findOne();
    const gd = settings?.googleDrive || {};
    res.json({
      success: true,
      isConnected: gd.isConnected || false,
      connectedEmail: gd.connectedEmail || '',
      connectedAt: gd.connectedAt || null,
      lastBackupAt: gd.lastBackupAt || null,
      lastBackupStatus: gd.lastBackupStatus || 'never',
      lastDailyBackupAt: gd.lastDailyBackupAt || null,
      lastDailyBackupStatus: gd.lastDailyBackupStatus || 'never',
      lastDailyBackupResults: gd.lastDailyBackupResults || [],
      sheetBackups: gd.sheetBackups ? Object.fromEntries(gd.sheetBackups) : {},
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── STEP 4: Disconnect Drive ─────────────────────────────────────────────────
exports.disconnect = async (req, res) => {
  try {
    await Settings.findOneAndUpdate(
      {},
      {
        $set: {
          'googleDrive.isConnected': false,
          'googleDrive.tokens': null,
          'googleDrive.connectedEmail': '',
        },
      }
    );
    res.json({ success: true, message: 'Google Drive disconnected successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── STEP 5: Manual backup for a specific sheet ───────────────────────────────
exports.manualBackupSheet = async (req, res) => {
  try {
    const { registerType } = req.params;
    const year  = parseInt(req.query.year,  10) || new Date().getFullYear();
    const month = parseInt(req.query.month, 10) || new Date().getMonth() + 1;

    const result = await backupSheetToDrive(registerType, year, month);
    res.json({ success: true, message: 'Sheet backed up to Google Drive successfully!', ...result });
  } catch (err) {
    // Mark failed in settings
    await Settings.findOneAndUpdate({}, { $set: { 'googleDrive.lastBackupStatus': 'failed' } });
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── STEP 6: Manual daily backup (all sheets) ────────────────────────────────
exports.manualDailyBackup = async (req, res) => {
  try {
    const results = await runDailyBackup();
    res.json({ success: true, message: 'Daily backup completed!', results });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
