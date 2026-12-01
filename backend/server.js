const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { seedInitialData } = require('./utils/seedData');

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB().then(() => {
  seedInitialData();

  // ─── Daily Drive Backup Cron (IST 11:00 PM = UTC 17:30) ─────────────────
  try {
    const cron = require('node-cron');
    const { runDailyBackup } = require('./utils/googleDriveService');
    // Every day at 23:00 IST (17:30 UTC)
    cron.schedule('30 17 * * *', async () => {
      console.log('[Cron] Running scheduled Google Drive daily backup...');
      try { await runDailyBackup(); }
      catch (e) { console.error('[Cron] Daily backup failed:', e.message); }
    }, { timezone: 'Asia/Kolkata' });
    console.log('✅ Google Drive daily backup cron scheduled (11:00 PM IST)');
  } catch (e) {
    console.warn('⚠️  Cron scheduler not available:', e.message);
  }
});

const app = express();

// Middleware
const configuredOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (process.env.NODE_ENV !== 'production') {
  configuredOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173');
}

const allowedOrigins = [...new Set(configuredOrigins)];

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (health checks, server-to-server, OAuth callbacks)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  })
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static uploads folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/delivery-boys', require('./routes/deliveryBoyRoutes'));
app.use('/api/milk', require('./routes/milkRoutes'));
app.use('/api/excel', require('./routes/excelRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/bills', require('./routes/billRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/expenses', require('./routes/expenseRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/registers', require('./routes/registerRoutes'));
app.use('/api/qrcodes', require('./routes/qrCodeRoutes'));
app.use('/api/allocations', require('./routes/allocationRoutes'));
app.use('/api/gdrive', require('./routes/gdriveRoutes'));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    appName: 'Sadguru Dairy - DairyManager API',
    marathiName: 'सद्गुरू डेअरी व्यवस्थापन',
    time: new Date().toISOString(),
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.stack);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Sadguru Dairy Backend Server running on port ${PORT}`);
});
