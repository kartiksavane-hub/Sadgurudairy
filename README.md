# SADGURU DAIRY (सद्गुरू डेअरी) – DairyManager

A modern, full-stack MERN Milk Dairy Business Management System engineered for **SADGURU DAIRY (सद्गुरू डेअरी)**, featuring digital Excel registers, daily morning & evening delivery tracking, dynamic sheet allocation, payment QR management, dairy products inventory, automated customer billing, and 1-click WhatsApp bill dispatch with +91 country formatting.

---

## 🌟 Key Highlights & Implementation Details

1. **Digital Excel Milk Delivery Register (Matching `EVENING MILK.xlsx`)**:
   - Built to mirror `EVENING MILK.xlsx` with exact Marathi headings:
     `अ. क्र `, `नाव `, `दूध प्रकार `, `भाव `, `एकूण दूध `, `रुपये `, `मागील बाकी `, `इतर`, `एकूण रुपये `, and Day `1` to `31` columns.
   - Live cell editing of daily quantities directly in the spreadsheet grid with automatic calculation of Total Litres (`=SUM(L:AP)`), Milk Amount (`=F*E`), and Grand Total (`=G+H+I`).
   - Genuine Excel Export (`.xlsx`) matching the original file formatting.
   - Excel Import with preview, column auto-detection, duplicate checking, and database update.
   - Pre-loaded with all **99 actual customer records** from `EVENING MILK.xlsx`.

2. **Bilingual Support (मराठी & English)**:
   - One-click language switcher pill in the top navigation bar.
   - Complete Marathi translation across all sidebar items, table headers, forms, status pills, and WhatsApp messages.

3. **Delivery Boy Mobile-First Interface**:
   - Streamlined mobile screen for delivery riders on motorbikes.
   - Quick Morning / Evening session switch.
   - One-tap "Mark Delivered" button using each customer's default milk quota.
   - Stepper controls (+ / -) for custom quantities, plus "Mark Absent" and "Mark Holiday".
   - Offline queue in LocalStorage with automatic background synchronization when online.

4. **1-Click WhatsApp Billing System**:
   - Formats phone numbers with country code `+91`.
   - Generates personalized Marathi & English bill summary with customer name, month, morning & evening litres, dairy products purchased, previous balance, total payable, and UPI payment ID.
   - Opens WhatsApp Web or WhatsApp Mobile app via official Click-to-Chat protocol.
   - Tracks sent status and timestamps.

5. **Dairy Products & Inventory Management**:
   - Pre-configured with Paneer, Cow Ghee, Buffalo Ghee, Dahi, Butter (लोणी), Buttermilk (ताक), Malai, and Lassi.
   - Record sales to customers (added to monthly milk bill) or counter cash sales.
   - Automatic stock reduction and stock movement ledger.

6. **Financial Management, Reports & PDF**:
   - Automated monthly bill generation.
   - Professional PDF invoice export with `|| Shree ||` `SADGURU DAIRY` header and itemized table.
   - Payments tracking (Cash, UPI, Bank Transfer, Cheque) and customer ledger.
   - Expense tracking and monthly Profit & Loss calculation.

---

## 🚀 Default Credentials

| Role | Username | Password | Access |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | Full administrative control & reports |
| **Delivery Boy** | `delivery1` | `delivery123` | Daily delivery panel & assigned customers |

> *Quick-login buttons are also available on the login page for instant 1-click credential autofill.*

---

## 💻 Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router v6, Axios, Lucide React, Recharts, xlsx (SheetJS), jsPDF & jsPDF-AutoTable.
- **Backend**: Node.js, Express.js, MongoDB (Local `127.0.0.1:27017` & Atlas compatible), Mongoose, JWT, bcryptjs, multer.

---

## 🛠️ How to Run the Project

### Prerequisites
- Node.js (v18+)
- MongoDB running locally at `mongodb://127.0.0.1:27017/dairy_manager` (or configure `MONGODB_URI` in `backend/.env`)

### 1. Start Backend Server
```bash
cd backend
npm install
node server.js
# Backend runs on http://localhost:5000
```

### 2. Start Frontend Dev Server
```bash
cd frontend
npm install
npm run dev
# Frontend runs on http://localhost:5173
```

---

## 📁 Project Structure

```
Dairy App/
├── EVENING MILK.xlsx          # Original reference spreadsheet with 99 customers
├── backend/
│   ├── config/db.js           # Mongoose MongoDB connection
│   ├── models/                # 10 MongoDB Collections
│   ├── controllers/           # REST API business logic
│   ├── routes/                # Express API routes
│   ├── utils/
│   │   ├── excelParser.js     # Parses EVENING MILK.xlsx
│   │   ├── excelGenerator.js  # Exports authentic EVENING MILK.xlsx format
│   │   └── seedData.js        # Seeds Admin, Delivery Boy, Products & 99 Customers
│   ├── server.js              # Express app entry point
│   └── .env                   # Environment variables
└── frontend/
    ├── src/
    │   ├── api/client.js      # Axios instance with JWT interceptor
    │   ├── context/           # AuthContext & LanguageContext (Marathi/English)
    │   ├── components/        # Sidebar, Navbar, StatCard, Modal, Layout
    │   └── pages/             # All 14 application pages
    └── index.html
```
