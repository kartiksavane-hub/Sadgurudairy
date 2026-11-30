const mongoose = require('mongoose');

const qrCodeSchema = new mongoose.Schema({
  slot: { type: String, required: true, unique: true, enum: ['QR1', 'QR2'] },
  name: { type: String, default: '' },
  upiId: { type: String, default: '' },
  imagePath: { type: String, default: '' },
  imageUrl: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('QRCode', qrCodeSchema);
