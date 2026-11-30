const Settings = require('../models/Settings');

// Get business settings
exports.getSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({});
    }
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update business settings
exports.updateSettings = async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings();
    }

    const {
      dairyName,
      marathiDairyName,
      ownerName,
      phone,
      whatsappPhone,
      address,
      email,
      logoUrl,
      defaultCowRate,
      defaultBuffaloRate,
      upiId,
      bankDetails,
      cloudApiEnabled,
      cloudApiConfig,
    } = req.body;

    // Validation
    if (phone && phone.trim().length < 8) {
      return res.status(400).json({ success: false, message: 'कृपया वैध फोन नंबर प्रविष्ट करा (Valid phone number required)' });
    }
    if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'कृपया वैध ईमेल आयडी प्रविष्ट करा (Valid email required)' });
    }

    if (dairyName !== undefined) settings.dairyName = dairyName.trim() || 'SADGURU DAIRY';
    if (marathiDairyName !== undefined) settings.marathiDairyName = marathiDairyName.trim() || 'सद्गुरू डेअरी';
    if (ownerName !== undefined) settings.ownerName = ownerName.trim();
    if (phone !== undefined) settings.phone = phone.trim();
    if (whatsappPhone !== undefined) settings.whatsappPhone = whatsappPhone.trim();
    if (address !== undefined) settings.address = address.trim();
    if (email !== undefined) settings.email = email.trim();
    if (logoUrl !== undefined) settings.logoUrl = logoUrl.trim();
    if (defaultCowRate !== undefined) settings.defaultCowRate = Number(defaultCowRate) || 60;
    if (defaultBuffaloRate !== undefined) settings.defaultBuffaloRate = Number(defaultBuffaloRate) || 75;
    if (upiId !== undefined) settings.upiId = upiId.trim() || 'sadgurudairy@okaxis';
    if (bankDetails !== undefined) {
      settings.bankDetails = {
        ...settings.bankDetails,
        ...bankDetails,
      };
    }
    if (cloudApiEnabled !== undefined) settings.cloudApiEnabled = !!cloudApiEnabled;
    if (cloudApiConfig !== undefined) {
      settings.cloudApiConfig = {
        ...settings.cloudApiConfig,
        ...cloudApiConfig,
      };
    }

    const updated = await settings.save();
    res.json({ success: true, message: 'Settings updated successfully', settings: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
