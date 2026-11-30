import React, { createContext, useContext, useState, useEffect } from 'react';

const translations = {
  mr: {
    // App Header
    dairyTitle: '|| श्री || सद्गुरू डेअरी',
    dairySubtitle: 'दूध व दुग्धजन्य पदार्थ व्यवस्थापन',
    welcome: 'स्वागत आहे',
    roleAdmin: 'व्यवस्थापक (Admin)',
    roleDelivery: 'डिलिव्हरी बॉय',
    logout: 'लॉगआउट',

    // Sidebar
    navDashboard: 'डॅशबोर्ड',
    navCustomers: 'ग्राहक यादी',
    navDeliveryBoys: 'डिलिव्हरी बॉईज',
    navMorningMilk: 'सकाळचे दूध',
    navEveningMilk: 'संध्याकाळचे दूध',
    navExcelRegister: 'एक्सेल रजिस्टर',
    navProducts: 'दुग्धजन्य पदार्थ',
    navStock: 'स्टॉक व्यवस्थापन',
    navBilling: 'बिलिंग आणि पावत्या',
    navWhatsApp: 'व्हॉट्सॲप बिल',
    navPayments: 'पेमेंट व वसुली',
    navExpenses: 'खर्च नोंदणी',
    navReports: 'व्यवसाय अहवाल',
    navSettings: 'सेटिंग्ज',

    // Common Buttons & Actions
    addCustomer: 'नवीन ग्राहक जोडा',
    importExcel: 'एक्सेल आयात करा',
    exportExcel: 'एक्सेल डाऊनलोड',
    downloadPdf: 'PDF डाऊनलोड',
    saveChanges: 'बदल जतन करा',
    cancel: 'रद्द करा',
    search: 'शोधा (नाव / क्र / फोन)...',
    filter: 'फिल्टर',
    all: 'सर्व',
    edit: 'संपादित करा',
    delete: 'हटवा',
    view: 'पहा',
    confirm: 'खात्री करा',
    sendWhatsApp: 'व्हॉट्सॲपवर पाठवा',
    recordPayment: 'पेमेंट जमा करा',
    addExpense: 'खर्च जोडा',
    addProduct: 'उत्पादन जोडा',
    addStock: 'स्टॉक भरा',

    // Table Headers
    srNo: 'अ. क्र.',
    name: 'नाव',
    phone: 'मोबाईल / व्हॉट्सॲप',
    milkType: 'दूध प्रकार',
    rate: 'भाव (₹)',
    dailyQty: 'दैनिक दूध (लि.)',
    morningQty: 'सकाळ (लि.)',
    eveningQty: 'संध्याकाळ (लि.)',
    totalMilk: 'एकूण दूध (लि.)',
    amount: 'रुपये',
    prevBalance: 'मागील बाकी',
    otherCharges: 'इतर आकार',
    totalAmount: 'एकूण रुपये',
    status: 'स्थिती',
    actions: 'कृती',

    // Statuses
    delivered: 'दूध दिले',
    absent: 'बंद / गैरहजर',
    holiday: 'सुट्टी',
    pending: 'प्रलंबित',
    paid: 'पूर्ण भरले',
    partiallyPaid: 'अंशतः भरले',
    unpaid: 'बाकी',
    cowMilk: 'गाय (Cow - G)',
    buffaloMilk: 'म्हैस (Buffalo - M)',

    // Dashboard Cards
    todayTotalMilk: 'आजचे एकूण दूध',
    todayMorningMilk: 'आज सकाळ दूध',
    todayEveningMilk: 'आज संध्याकाळ दूध',
    todaySales: 'आजची एकूण विक्री',
    monthlySales: 'या महिन्याची विक्री',
    pendingPayments: 'एकूण बाकी रक्कम',
    activeCustomers: 'एकूण सक्रिय ग्राहक',
    totalExpenses: 'या महिन्याचा खर्च',
    estimatedProfit: 'अंदाजे नफा',
  },
  en: {
    dairyTitle: 'Sadguru Dairy',
    dairySubtitle: 'Milk & Dairy Business Management',
    welcome: 'Welcome',
    roleAdmin: 'Administrator',
    roleDelivery: 'Delivery Partner',
    logout: 'Logout',

    navDashboard: 'Dashboard',
    navCustomers: 'Customers',
    navDeliveryBoys: 'Delivery Boys',
    navMorningMilk: 'Morning Milk',
    navEveningMilk: 'Evening Milk',
    navExcelRegister: 'Excel Register',
    navProducts: 'Products',
    navStock: 'Stock Management',
    navBilling: 'Billing & Invoices',
    navWhatsApp: 'WhatsApp Bills',
    navPayments: 'Payments',
    navExpenses: 'Expenses',
    navReports: 'Reports',
    navSettings: 'Settings',

    addCustomer: 'Add Customer',
    importExcel: 'Import Excel',
    exportExcel: 'Export Excel',
    downloadPdf: 'Download PDF',
    saveChanges: 'Save Changes',
    cancel: 'Cancel',
    search: 'Search (Name / ID / Phone)...',
    filter: 'Filter',
    all: 'All',
    edit: 'Edit',
    delete: 'Delete',
    view: 'View',
    confirm: 'Confirm',
    sendWhatsApp: 'Send WhatsApp',
    recordPayment: 'Record Payment',
    addExpense: 'Add Expense',
    addProduct: 'Add Product',
    addStock: 'Add Stock',

    srNo: 'Sr. No.',
    name: 'Customer Name',
    phone: 'WhatsApp / Phone',
    milkType: 'Milk Type',
    rate: 'Rate (₹)',
    dailyQty: 'Daily Qty (L)',
    morningQty: 'Morning (L)',
    eveningQty: 'Evening (L)',
    totalMilk: 'Total Milk (L)',
    amount: 'Amount (₹)',
    prevBalance: 'Prev Balance',
    otherCharges: 'Other Charges',
    totalAmount: 'Grand Total (₹)',
    status: 'Status',
    actions: 'Actions',

    delivered: 'Delivered',
    absent: 'Absent',
    holiday: 'Holiday',
    pending: 'Pending',
    paid: 'Paid',
    partiallyPaid: 'Partial',
    unpaid: 'Unpaid',
    cowMilk: 'Cow (G)',
    buffaloMilk: 'Buffalo (M)',

    todayTotalMilk: "Today's Total Milk",
    todayMorningMilk: 'Today Morning Milk',
    todayEveningMilk: 'Today Evening Milk',
    todaySales: "Today's Sales",
    monthlySales: 'Monthly Sales',
    pendingPayments: 'Pending Payments',
    activeCustomers: 'Active Customers',
    totalExpenses: 'Monthly Expenses',
    estimatedProfit: 'Estimated Profit',
  },
};

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => localStorage.getItem('dairy_lang') || 'mr');

  const toggleLanguage = () => {
    const nextLang = lang === 'mr' ? 'en' : 'mr';
    setLang(nextLang);
    localStorage.setItem('dairy_lang', nextLang);
  };

  const t = (key) => {
    return (translations[lang] && translations[lang][key]) || translations.en[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
