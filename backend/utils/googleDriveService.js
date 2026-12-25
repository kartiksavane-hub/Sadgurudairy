/**
 * Google Drive Backup Service - Sadguru Dairy
 * सद्गुरू डेअरी - Google Drive बॅकअप सेवा
 * 
 * Uses Google OAuth2 + Drive API v3 to automatically upload Excel backups.
 */

const { google } = require('googleapis');
const XLSX = require('xlsx');
const Settings = require('../models/Settings');
const RegisterRow = require('../models/RegisterRow');
const MilkSheet = require('../models/MilkSheet');

// ─── OAuth2 Client ────────────────────────────────────────────────────────────
const getOAuth2Client = () => {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/gdrive/oauth/callback'
  );
};

// ─── Load saved tokens from Settings ─────────────────────────────────────────
const getAuthenticatedClient = async () => {
  const settings = await Settings.findOne();
  if (!settings || !settings.googleDrive || !settings.googleDrive.tokens) {
    throw new Error('Google Drive not connected. Please connect from Admin Settings.');
  }
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(settings.googleDrive.tokens);
  // Auto-refresh token if expired
  oauth2Client.on('tokens', async (newTokens) => {
    try {
      const s = await Settings.findOne();
      if (s) {
        s.googleDrive.tokens = { ...s.googleDrive.tokens, ...newTokens };
        await s.save();
      }
    } catch (e) { console.error('Token refresh save error:', e.message); }
  });
  return oauth2Client;
};

// ─── Marathi month names ───────────────────────────────────────────────────────
const MARATHI_MONTHS = [
  'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
  'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'
];

const ENGLISH_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// ─── Ensure folder exists in Drive (create if missing) ───────────────────────
const ensureDriveFolder = async (drive, name, parentId = null) => {
  const query = [
    `name = '${name.replace(/'/g, "\\'")}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
    parentId ? `'${parentId}' in parents` : `'root' in parents`,
  ].join(' and ');

  const res = await drive.files.list({ q: query, fields: 'files(id, name)', pageSize: 1 });
  if (res.data.files && res.data.files.length > 0) {
    return res.data.files[0].id;
  }
  // Create folder
  const created = await drive.files.create({
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: parentId ? [parentId] : [],
    },
    fields: 'id',
  });
  return created.data.id;
};

// ─── Get/Create the full folder path for a sheet ─────────────────────────────
// Structure: Sadguru Dairy / Dairy Backups / 2026 / November / <SheetName> /
const getSheetFolderId = async (drive, sheetName, year, month) => {
  const rootId     = await ensureDriveFolder(drive, 'Sadguru Dairy');
  const backupId   = await ensureDriveFolder(drive, 'Dairy Backups', rootId);
  const yearId     = await ensureDriveFolder(drive, String(year), backupId);
  const monthId    = await ensureDriveFolder(drive, ENGLISH_MONTHS[month - 1], yearId);
  const sheetId    = await ensureDriveFolder(drive, sheetName, monthId);
  return sheetId;
};

// ─── Get/Create Daily Complete Backup folder ──────────────────────────────────
const getDailyFolderId = async (drive, year, month) => {
  const rootId   = await ensureDriveFolder(drive, 'Sadguru Dairy');
  const backupId = await ensureDriveFolder(drive, 'Dairy Backups', rootId);
  const yearId   = await ensureDriveFolder(drive, String(year), backupId);
  const monthId  = await ensureDriveFolder(drive, ENGLISH_MONTHS[month - 1], yearId);
  const dailyId  = await ensureDriveFolder(drive, 'Daily Complete Backup', monthId);
  return dailyId;
};

// ─── Generate Excel buffer for one sheet (Separate Cow & Buffalo rows) ───────
const generateExcelBuffer = (rows, sheetDoc, year, month) => {
  const sheetDisplayName = sheetDoc ? sheetDoc.name : 'Sheet';
  const sheetTitle = `${sheetDisplayName} - ${MARATHI_MONTHS[month - 1]} ${year}`;

  const headerRow1 = ['SADGURU DAIRY (सद्गुरू डेअरी)', '', sheetTitle, '', '', '', '', '', '', '', '', '', ''];
  const headerRow2 = [
    'अ. क्र ', 'नाव ', '',
    'दूध प्रकार ', 'भाव ',
    'एकूण दूध (लि.)', 'दूध रक्कम ',
    'मागील बाकी ', 'इतर', 'एकूण रुपये ',
    '',
  ];
  for (let d = 1; d <= 31; d++) headerRow2.push(String(d));

  const dataRows = [];
  rows.forEach((r) => {
    const cowDays = [], buffDays = [];
    for (let d = 1; d <= 31; d++) {
      cowDays.push(r.days?.[`d${d}`] || 0);
      buffDays.push(r.buffDays?.[`d${d}`] || 0);
    }
    const totalCow  = Number(cowDays.reduce((s, v) => s + (v || 0), 0).toFixed(2));
    const totalBuff = Number(buffDays.reduce((s, v) => s + (v || 0), 0).toFixed(2));
    const cowRate   = r.rate || 60;
    const buffRate  = r.buffaloRate || 75;
    const cowAmt    = Number((totalCow * cowRate).toFixed(2));
    const buffAmt   = Number((totalBuff * buffRate).toFixed(2));

    if (r.milkType === 'B') {
      // Line 1: Cow Milk Line
      dataRows.push([
        r.srNo, `${r.name} (गाय)`, '',
        'गाय दूध', cowRate,
        totalCow, cowAmt,
        0, 0, cowAmt, '',
        ...cowDays,
      ]);
      // Line 2: Buffalo Milk Line
      const grossBuff = Number((buffAmt + (r.prevBalance || 0) + (r.otherCharges || 0)).toFixed(2));
      dataRows.push([
        r.srNo, `${r.name} (म्हैस)`, '',
        'म्हैस दूध', buffRate,
        totalBuff, buffAmt,
        r.prevBalance || 0, r.otherCharges || 0, grossBuff, '',
        ...buffDays,
      ]);
    } else if (r.milkType === 'M') {
      // Buffalo Only Line
      const grossBuff = Number((buffAmt + (r.prevBalance || 0) + (r.otherCharges || 0)).toFixed(2));
      dataRows.push([
        r.srNo, r.name, '',
        'म्हैस दूध', buffRate,
        totalBuff, buffAmt,
        r.prevBalance || 0, r.otherCharges || 0, grossBuff, '',
        ...buffDays,
      ]);
    } else {
      // Cow Only Line
      const grossCow = Number((cowAmt + (r.prevBalance || 0) + (r.otherCharges || 0)).toFixed(2));
      dataRows.push([
        r.srNo, r.name, '',
        'गाय दूध', cowRate,
        totalCow, cowAmt,
        r.prevBalance || 0, r.otherCharges || 0, grossCow, '',
        ...cowDays,
      ]);
    }
  });

  const wsData = [headerRow1, headerRow2, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `${sheetDoc?.sheetId || 'sheet'}_${month}`.substring(0, 31));
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

// ─── Upload a buffer to Google Drive (overwrite file of same name in folder) ─
const uploadToFolder = async (drive, folderId, filename, buffer) => {
  // Check if file already exists (preserve history by using timestamp in name)
  const resource = { name: filename, parents: [folderId] };
  const media = {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    body: require('stream').Readable.from(buffer),
  };
  const file = await drive.files.create({ requestBody: resource, media, fields: 'id,name,webViewLink' });
  return file.data;
};

// ─── Helper: sort rows by custom sortOrder with srNo fallback ─────────────────
const sortRowsByDisplayOrder = (rows) => {
  return [...rows].sort((a, b) => {
    const posA =
      typeof a.sortOrder === 'number' && !Number.isNaN(a.sortOrder)
        ? a.sortOrder
        : (a.srNo ?? Number.MAX_SAFE_INTEGER);
    const posB =
      typeof b.sortOrder === 'number' && !Number.isNaN(b.sortOrder)
        ? b.sortOrder
        : (b.srNo ?? Number.MAX_SAFE_INTEGER);
    if (posA !== posB) return posA - posB;
    return (a.srNo || 0) - (b.srNo || 0);
  });
};

// ─── Backup a single sheet to Drive ──────────────────────────────────────────
const backupSheetToDrive = async (registerType, year, month) => {
  const auth = await getAuthenticatedClient();
  const drive = google.drive({ version: 'v3', auth });

  const [rawRows, sheetDoc] = await Promise.all([
    RegisterRow.find({ registerType, year, month }).sort({ srNo: 1 }),
    MilkSheet.findOne({ sheetId: registerType }),
  ]);
  const rows = sortRowsByDisplayOrder(rawRows);

  const sheetName = sheetDoc ? sheetDoc.name.replace(/[\/\\:*?"<>|]/g, '_') : registerType;
  const folderId  = await getSheetFolderId(drive, sheetName, year, month);

  // IST timestamp for filename
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const ts  = ist.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `${registerType}_${year}_${String(month).padStart(2, '0')}_${ts}.xlsx`;

  const buffer = generateExcelBuffer(rows, sheetDoc, year, month);
  const uploaded = await uploadToFolder(drive, folderId, filename, buffer);

  // Update last backup info in Settings
  await Settings.findOneAndUpdate({}, {
    $set: {
      'googleDrive.lastBackupAt': now,
      'googleDrive.lastBackupStatus': 'success',
      [`googleDrive.sheetBackups.${registerType}`]: { at: now, status: 'success', fileId: uploaded.id },
    }
  });

  return { filename, fileId: uploaded.id, webViewLink: uploaded.webViewLink };
};

// ─── Daily backup of ALL sheets ───────────────────────────────────────────────
const runDailyBackup = async () => {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const year  = ist.getFullYear();
  const month = ist.getMonth() + 1;

  let auth, drive;
  try {
    auth  = await getAuthenticatedClient();
    drive = google.drive({ version: 'v3', auth });
  } catch (err) {
    await Settings.findOneAndUpdate({}, { $set: { 'googleDrive.lastDailyBackupStatus': 'failed', 'googleDrive.lastDailyBackupError': err.message } });
    console.error('[Drive Daily Backup] Not connected:', err.message);
    return;
  }

  const sheets = await MilkSheet.find({ isArchived: false }).sort({ order: 1 });
  const dailyFolderId = await getDailyFolderId(drive, year, month);
  const ts = ist.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const results = [];

  for (const sheet of sheets) {
    try {
      const rows = sortRowsByDisplayOrder(
        await RegisterRow.find({ registerType: sheet.sheetId, year, month }).sort({ srNo: 1 })
      );
      const buffer = generateExcelBuffer(rows, sheet, year, month);
      const filename = `${sheet.sheetId}_${ts}.xlsx`;
      const uploaded = await uploadToFolder(drive, dailyFolderId, filename, buffer);
      results.push({ sheetId: sheet.sheetId, status: 'success', fileId: uploaded.id });
    } catch (err) {
      results.push({ sheetId: sheet.sheetId, status: 'failed', error: err.message });
    }
  }

  await Settings.findOneAndUpdate({}, {
    $set: {
      'googleDrive.lastDailyBackupAt': now,
      'googleDrive.lastDailyBackupStatus': results.every(r => r.status === 'success') ? 'success' : 'partial',
      'googleDrive.lastDailyBackupResults': results,
    }
  });

  console.log(`[Drive Daily Backup] Done. ${results.filter(r => r.status === 'success').length}/${results.length} sheets backed up.`);
  return results;
};

// ─── Exports ──────────────────────────────────────────────────────────────────
module.exports = {
  getOAuth2Client,
  getAuthenticatedClient,
  backupSheetToDrive,
  runDailyBackup,
  generateExcelBuffer,
  ensureDriveFolder,
};
