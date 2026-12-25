const express = require('express');
const router = express.Router();
const { protect, adminOnly, adminOrStaff } = require('../middleware/auth');
const rc = require('../controllers/registerController');

// Dynamic Sheet Management (Admin)
router.get('/sheets', protect, adminOrStaff, rc.getMilkSheets);
router.post('/sheets', protect, adminOnly, rc.createMilkSheet);
router.put('/sheets/:sheetId', protect, adminOnly, rc.updateMilkSheet);
router.delete('/sheets/:sheetId', protect, adminOnly, rc.deleteMilkSheet);

// Register Rows CRUD
router.get('/:registerType/rows', protect, adminOrStaff, rc.getRegisterRows);
router.get('/:registerType/export', protect, adminOrStaff, rc.exportToExcel);
router.post('/:registerType/rows', protect, adminOrStaff, rc.addRow);
router.put('/rows/:id', protect, adminOrStaff, rc.updateRow);
router.delete('/rows/:id', protect, adminOrStaff, rc.deleteRow);
router.put('/:registerType/reorder', protect, adminOrStaff, rc.reorderRows);
router.post('/:registerType/bulk-save', protect, adminOrStaff, rc.bulkSaveRows);

module.exports = router;
