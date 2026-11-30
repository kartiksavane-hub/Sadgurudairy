const QRCode = require('../models/QRCode');
const path = require('path');
const fs = require('fs');

// Get both QR codes
exports.getQRCodes = async (req, res) => {
  try {
    let qr1 = await QRCode.findOne({ slot: 'QR1' });
    let qr2 = await QRCode.findOne({ slot: 'QR2' });

    if (!qr1) {
      qr1 = { slot: 'QR1', name: 'Primary Dairy QR', upiId: 'sadgurudairy@okaxis', imageUrl: '', isActive: true };
    }
    if (!qr2) {
      qr2 = { slot: 'QR2', name: 'Secondary Dairy QR', upiId: 'sadgurudairy2@okaxis', imageUrl: '', isActive: false };
    }

    res.json({ success: true, qr1, qr2 });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update/Upload a QR code
exports.updateQRCode = async (req, res) => {
  try {
    const { slot } = req.params;
    if (!['QR1', 'QR2'].includes(slot)) {
      return res.status(400).json({ success: false, message: 'Invalid slot. Must be QR1 or QR2.' });
    }

    const updateData = { updatedAt: new Date() };

    if (req.body.name !== undefined) updateData.name = req.body.name;
    if (req.body.upiId !== undefined) updateData.upiId = req.body.upiId;
    if (req.body.isActive !== undefined) {
      updateData.isActive = req.body.isActive === 'true' || req.body.isActive === true;
    }

    if (req.file) {
      // Remove old image if exists
      const existing = await QRCode.findOne({ slot });
      if (existing && existing.imagePath) {
        const oldFile = path.join(__dirname, '..', existing.imagePath);
        if (fs.existsSync(oldFile)) {
          try {
            fs.unlinkSync(oldFile);
          } catch (e) {
            console.error('Failed to remove old QR image:', e.message);
          }
        }
      }

      updateData.imagePath = `uploads/qr/${req.file.filename}`;
      updateData.imageUrl = `/uploads/qr/${req.file.filename}`;
    }

    const qr = await QRCode.findOneAndUpdate(
      { slot },
      { $set: updateData },
      { upsert: true, new: true }
    );

    res.json({
      success: true,
      message: `${slot} updated successfully`,
      qr,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get QR Image as Base64 for PDF or Client
exports.getQRImage = async (req, res) => {
  try {
    const { slot } = req.params;
    const qr = await QRCode.findOne({ slot });
    if (!qr || !qr.imagePath) {
      return res.status(404).json({ success: false, message: 'QR image not found' });
    }

    const filePath = path.join(__dirname, '..', qr.imagePath);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'QR file missing on disk' });
    }

    res.sendFile(filePath);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
