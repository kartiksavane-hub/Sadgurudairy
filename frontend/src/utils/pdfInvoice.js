import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

/**
 * Generate a professional, print-ready SINGLE-PAGE A4 PDF Invoice for Sadguru Dairy
 * 
 * Requirements:
 * 1. Fits on ONE single A4 page for normal billing cases.
 * 2. Three side-by-side vertical columns for Daily Milk Details:
 *      Col 1: Days 1-10
 *      Col 2: Days 11-20
 *      Col 3: Days 21-30/31 (dynamic daysInMonth)
 * 3. Cow Milk and Buffalo Milk on completely separate lines.
 * 4. Other Products in a separate table (Date, Product, Qty & Unit, Rate, Amount).
 * 5. Larger, readable Marathi slogan.
 * 6. Admin-selected QR code + UPI ID.
 * 7. Privacy: NO Paid Amount or Remaining Balance displayed to customers.
 * 8. Clean, standard professional typography that prints well in B&W or color.
 *
 * @param {Object} bill - Bill document
 * @param {Object} qrData - Selected QR code data ({ dataUrl, upiId, name, slot })
 * @param {Object} dairySettings - Dairy settings (phone, address, etc.)
 * @returns {Promise<jsPDF>} Generated jsPDF document
 */
export const generateSadguruInvoicePdf = async (bill, qrData = null, dairySettings = {}) => {
  const monthNamesMarathi = [
    'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
    'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर'
  ];
  const monthNamesEnglish = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const monthIdx = (bill.month || 1) - 1;
  const monthLabel = `${monthNamesMarathi[monthIdx]} (${monthNamesEnglish[monthIdx]}) ${bill.year}`;
  const billDate = new Date(bill.billDate || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const isBoth = bill.milkType === 'B' || (bill.cowMilkLitres > 0 && bill.buffaloLitres > 0);
  const isBuffOnly = bill.milkType === 'M' && !(bill.cowMilkLitres > 0);
  const isCowOnly = !isBoth && !isBuffOnly;

  const cowQty = bill.cowMilkLitres !== undefined ? bill.cowMilkLitres : (isBuffOnly ? 0 : bill.totalLitres || 0);
  const cowRate = bill.cowMilkRate || bill.milkRate || 60;
  const cowAmt = bill.cowMilkAmount !== undefined ? bill.cowMilkAmount : (cowQty * cowRate);

  const buffQty = bill.buffaloLitres || 0;
  const buffRate = bill.buffaloRate || 75;
  const buffAmt = bill.buffaloAmount !== undefined ? bill.buffaloAmount : (buffQty * buffRate);

  const totalLitres = bill.totalLitres || (cowQty + buffQty);
  const milkAmount = bill.milkAmount || (cowAmt + buffAmt);
  const productAmount = bill.productAmount || 0;
  const finalAmount = bill.finalAmount || (milkAmount + productAmount);

  // Dynamic Business Profile (Historical protection for finalized bills; latest settings for new/drafts)
  const profile = bill.businessProfile || {};
  const isFinalized = bill.status === 'paid' && profile.phone;
  const dairyName = (isFinalized && profile.dairyName ? profile.dairyName : (dairySettings.dairyName || profile.dairyName || 'SADGURU DAIRY'));
  const marathiDairyName = (isFinalized && profile.marathiDairyName ? profile.marathiDairyName : (dairySettings.marathiDairyName || profile.marathiDairyName || 'सद्गुरू डेअरी'));
  const dairyPhone = (isFinalized && profile.phone ? profile.phone : (dairySettings.phone || profile.phone || ''));
  const dairyWhatsApp = (isFinalized && profile.whatsappPhone ? profile.whatsappPhone : (dairySettings.whatsappPhone || profile.whatsappPhone || dairyPhone));
  const dairyAddress = (isFinalized && profile.address ? profile.address : (dairySettings.address || profile.address || ''));
  const dairyEmail = (isFinalized && profile.email ? profile.email : (dairySettings.email || profile.email || ''));
  const upiId = qrData?.upiId || (isFinalized && profile.upiId ? profile.upiId : (dairySettings.upiId || profile.upiId || 'sadgurudairy@okaxis'));
  const logoUrl = (isFinalized && profile.logoUrl ? profile.logoUrl : (dairySettings.logoUrl || profile.logoUrl || null));
  const qrName = qrData?.name || (bill.selectedQRCode === 'QR2' ? `${dairyName} Secondary UPI` : `${dairyName} Primary UPI`);

  // Days in this billing month
  const daysInMonth = new Date(bill.year || 2026, bill.month || 1, 0).getDate();

  // Daily Milk Breakdown (actual 28..31 records)
  const dailyRecords = (bill.dailyMilkBreakdown && bill.dailyMilkBreakdown.length > 0)
    ? bill.dailyMilkBreakdown
    : Array.from({ length: daysInMonth }, (_, i) => ({
        day: i + 1,
        date: `${String(i + 1).padStart(2, '0')}/${String(bill.month || 1).padStart(2, '0')}/${bill.year}`,
        cowLitres: isBuffOnly ? 0 : (cowQty > 0 ? Number((cowQty / daysInMonth).toFixed(2)) : 0),
        buffaloLitres: isCowOnly ? 0 : (buffQty > 0 ? Number((buffQty / daysInMonth).toFixed(2)) : 0),
        totalLitres: totalLitres > 0 ? Number((totalLitres / daysInMonth).toFixed(2)) : 0,
      }));

  // Build HTML for Milk Summary Table (Cow & Buffalo on separate lines)
  let milkSummaryRowsHtml = '';
  if (cowQty > 0 || isCowOnly || isBoth) {
    milkSummaryRowsHtml += `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 5px 8px; text-align: center; font-weight: 700; color: #475569;">1</td>
        <td style="padding: 5px 8px; font-weight: 700; color: #b45309;">
          🥛 गाय दूध पुरवठा (Cow Milk)
        </td>
        <td style="padding: 5px 8px; text-align: center; font-weight: 800; color: #b45309;">
          ${cowQty.toFixed(2)} L
        </td>
        <td style="padding: 5px 8px; text-align: right; font-weight: 600;">₹${cowRate.toFixed(2)}</td>
        <td style="padding: 5px 8px; text-align: right; font-weight: 800; color: #0f172a;">₹${cowAmt.toFixed(2)}</td>
      </tr>
    `;
  }
  if (buffQty > 0 || isBuffOnly || isBoth) {
    const sr = (cowQty > 0 || isCowOnly || isBoth) ? 2 : 1;
    milkSummaryRowsHtml += `
      <tr style="border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 5px 8px; text-align: center; font-weight: 700; color: #475569;">${sr}</td>
        <td style="padding: 5px 8px; font-weight: 700; color: #6b21a8;">
          🥛 म्हैस दूध पुरवठा (Buffalo Milk)
        </td>
        <td style="padding: 5px 8px; text-align: center; font-weight: 800; color: #6b21a8;">
          ${buffQty.toFixed(2)} L
        </td>
        <td style="padding: 5px 8px; text-align: right; font-weight: 600;">₹${buffRate.toFixed(2)}</td>
        <td style="padding: 5px 8px; text-align: right; font-weight: 800; color: #0f172a;">₹${buffAmt.toFixed(2)}</td>
      </tr>
    `;
  }
  // Total milk line
  milkSummaryRowsHtml += `
    <tr style="background-color: #f1f5f9; font-weight: 800; border-top: 1px solid #cbd5e1;">
      <td style="padding: 5px 8px; text-align: center;">-</td>
      <td style="padding: 5px 8px; color: #047857;">एकूण दूध (Total Milk)</td>
      <td style="padding: 5px 8px; text-align: center; font-weight: 900; color: #047857;">${totalLitres.toFixed(2)} L</td>
      <td style="padding: 5px 8px; text-align: right; color: #64748b;">-</td>
      <td style="padding: 5px 8px; text-align: right; font-weight: 900; color: #047857;">₹${milkAmount.toFixed(2)}</td>
    </tr>
  `;

  // Build HTML for Other Products Details
  let otherProductsSectionHtml = '';
  if (bill.productItems && bill.productItems.length > 0) {
    let pRows = '';
    bill.productItems.forEach((p, idx) => {
      const pDate = p.date ? new Date(p.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '-';
      pRows += `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 4px 6px; text-align: center; font-weight: 600; color: #475569;">${idx + 1}</td>
          <td style="padding: 4px 6px; font-weight: 600; color: #334155;">${pDate}</td>
          <td style="padding: 4px 6px; font-weight: 700; color: #0f172a;">${p.productName || 'दुग्धजन्य उत्पादन'}</td>
          <td style="padding: 4px 6px; text-align: center; font-weight: 700; color: #0369a1;">${p.quantity} ${p.unit || 'नग'}</td>
          <td style="padding: 4px 6px; text-align: right; font-weight: 600;">₹${(p.unitPrice || 0).toFixed(2)}</td>
          <td style="padding: 4px 6px; text-align: right; font-weight: 800; color: #0f172a;">₹${(p.totalAmount || 0).toFixed(2)}</td>
        </tr>
      `;
    });

    otherProductsSectionHtml = `
      <div style="margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <div style="font-size: 11px; font-weight: 800; color: #0f172a; text-transform: uppercase;">
            🛍️ इतर दुग्धजन्य पदार्थ तपशील (Other Products)
          </div>
          <div style="font-size: 10.5px; font-weight: 700; color: #0284c7;">
            एकूण इतर पदार्थ: ₹${productAmount.toFixed(2)}
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 10px; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden;">
          <thead>
            <tr style="background-color: #334155; color: #ffffff;">
              <th style="padding: 4px 6px; text-align: center; width: 30px;">क्र.</th>
              <th style="padding: 4px 6px; text-align: left; width: 70px;">तारीख</th>
              <th style="padding: 4px 6px; text-align: left;">उत्पादन (Product)</th>
              <th style="padding: 4px 6px; text-align: center; width: 95px;">प्रमाण (Qty & Unit)</th>
              <th style="padding: 4px 6px; text-align: right; width: 65px;">दर</th>
              <th style="padding: 4px 6px; text-align: right; width: 80px;">रक्कम</th>
            </tr>
          </thead>
          <tbody>
            ${pRows}
          </tbody>
        </table>
      </div>
    `;
  }

  // Helper to build one 10-day vertical column table
  const build10DayColumn = (startDay, endDay, title) => {
    let rowsHtml = '';
    let subCow = 0;
    let subBuff = 0;
    let subTotal = 0;

    for (let d = startDay; d <= endDay; d++) {
      const entry = dailyRecords.find((r) => r.day === d) || {
        day: d,
        date: `${String(d).padStart(2, '0')}/${String(bill.month || 1).padStart(2, '0')}/${bill.year}`,
        cowLitres: 0,
        buffaloLitres: 0,
        totalLitres: 0,
      };

      const cL = entry.cowLitres || 0;
      const bL = entry.buffaloLitres || 0;
      const tL = entry.totalLitres || (cL + bL);

      subCow += cL;
      subBuff += bL;
      subTotal += tL;

      const dayStr = String(d).padStart(2, '0');
      let cells = '';

      if (isBoth) {
        cells = `
          <td style="padding: 2.5px 3px; text-align: center; font-weight: 700; color: #0f172a; width: 28px;">${dayStr}</td>
          <td style="padding: 2.5px 3px; text-align: center; font-weight: 600; color: ${cL > 0 ? '#b45309' : '#94a3b8'}; width: 44px;">${cL > 0 ? cL.toFixed(1) : '-'}</td>
          <td style="padding: 2.5px 3px; text-align: center; font-weight: 600; color: ${bL > 0 ? '#6b21a8' : '#94a3b8'}; width: 44px;">${bL > 0 ? bL.toFixed(1) : '-'}</td>
          <td style="padding: 2.5px 3px; text-align: center; font-weight: 800; color: ${tL > 0 ? '#047857' : '#94a3b8'}; width: 48px;">${tL > 0 ? tL.toFixed(1) + 'L' : '-'}</td>
        `;
      } else if (isCowOnly) {
        cells = `
          <td style="padding: 3px 5px; text-align: center; font-weight: 700; color: #0f172a; width: 40px;">${dayStr}</td>
          <td style="padding: 3px 5px; text-align: center; font-weight: 800; color: ${cL > 0 ? '#b45309' : '#94a3b8'};">${cL > 0 ? cL.toFixed(1) + ' L' : '-'}</td>
        `;
      } else {
        // isBuffOnly
        cells = `
          <td style="padding: 3px 5px; text-align: center; font-weight: 700; color: #0f172a; width: 40px;">${dayStr}</td>
          <td style="padding: 3px 5px; text-align: center; font-weight: 800; color: ${bL > 0 ? '#6b21a8' : '#94a3b8'};">${bL > 0 ? bL.toFixed(1) + ' L' : '-'}</td>
        `;
      }

      rowsHtml += `
        <tr style="border-bottom: 1px solid #e2e8f0; ${d % 2 === 0 ? 'background-color: #f8fafc;' : ''}">
          ${cells}
        </tr>
      `;
    }

    // Pad February or 30-day month rows so all 3 columns stay aligned in height
    const rowsCount = endDay - startDay + 1;
    if (rowsCount < 10) {
      const padCount = 10 - rowsCount;
      for (let p = 0; p < padCount; p++) {
        const colSpan = isBoth ? 4 : 2;
        rowsHtml += `
          <tr style="border-bottom: 1px solid #e2e8f0; height: 18px;">
            <td colspan="${colSpan}" style="padding: 2px; text-align: center; color: #cbd5e1;">—</td>
          </tr>
        `;
      }
    }

    let colHeaders = '';
    let subTotalCell = '';

    if (isBoth) {
      colHeaders = `
        <tr style="background-color: #0f172a; color: #ffffff; font-size: 9px;">
          <th style="padding: 3px 2px; text-align: center;">दि.</th>
          <th style="padding: 3px 2px; text-align: center; color: #fde68a;">गाय</th>
          <th style="padding: 3px 2px; text-align: center; color: #e9d5ff;">म्हैस</th>
          <th style="padding: 3px 2px; text-align: center; color: #a7f3d0;">एकूण</th>
        </tr>
      `;
      subTotalCell = `
        <tr style="background-color: #f1f5f9; font-weight: 800; border-top: 1px solid #cbd5e1; font-size: 9px;">
          <td style="padding: 3px 2px; text-align: center; color: #475569;">उप</td>
          <td style="padding: 3px 2px; text-align: center; color: #b45309;">${subCow > 0 ? subCow.toFixed(1) : '-'}</td>
          <td style="padding: 3px 2px; text-align: center; color: #6b21a8;">${subBuff > 0 ? subBuff.toFixed(1) : '-'}</td>
          <td style="padding: 3px 2px; text-align: center; color: #047857; font-weight: 900;">${subTotal.toFixed(1)}L</td>
        </tr>
      `;
    } else if (isCowOnly) {
      colHeaders = `
        <tr style="background-color: #0f172a; color: #ffffff; font-size: 9.5px;">
          <th style="padding: 3px 4px; text-align: center; width: 40px;">दिनांक</th>
          <th style="padding: 3px 4px; text-align: center; color: #fde68a;">गाय दूध (L)</th>
        </tr>
      `;
      subTotalCell = `
        <tr style="background-color: #f1f5f9; font-weight: 800; border-top: 1px solid #cbd5e1; font-size: 9.5px;">
          <td style="padding: 3px 4px; text-align: center; color: #475569;">उप-एकूण:</td>
          <td style="padding: 3px 4px; text-align: center; color: #047857; font-weight: 900;">${subTotal.toFixed(1)} L</td>
        </tr>
      `;
    } else {
      // isBuffOnly
      colHeaders = `
        <tr style="background-color: #0f172a; color: #ffffff; font-size: 9.5px;">
          <th style="padding: 3px 4px; text-align: center; width: 40px;">दिनांक</th>
          <th style="padding: 3px 4px; text-align: center; color: #e9d5ff;">म्हैस दूध (L)</th>
        </tr>
      `;
      subTotalCell = `
        <tr style="background-color: #f1f5f9; font-weight: 800; border-top: 1px solid #cbd5e1; font-size: 9.5px;">
          <td style="padding: 3px 4px; text-align: center; color: #475569;">उप-एकूण:</td>
          <td style="padding: 3px 4px; text-align: center; color: #047857; font-weight: 900;">${subTotal.toFixed(1)} L</td>
        </tr>
      `;
    }

    return `
      <div style="flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; background-color: #ffffff;">
        <div style="background-color: #e2e8f0; padding: 3px 6px; font-size: 10px; font-weight: 800; color: #0f172a; text-align: center; border-bottom: 1px solid #cbd5e1;">
          ${title}
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 9.5px;">
          <thead>
            ${colHeaders}
          </thead>
          <tbody>
            ${rowsHtml}
            ${subTotalCell}
          </tbody>
        </table>
      </div>
    `;
  };

  // Build the 3 side-by-side columns
  const col1Html = build10DayColumn(1, 10, 'दिवस १ ते १० (Day 1–10)');
  const col2Html = build10DayColumn(11, 20, 'दिवस ११ ते २० (Day 11–20)');
  const col3Title = `दिवस २१ ते ${daysInMonth} (Day 21–${daysInMonth})`;
  const col3Html = build10DayColumn(21, daysInMonth, col3Title);

  // Create temporary off-screen container for rendering
  const mountContainer = document.createElement('div');
  mountContainer.style.position = 'fixed';
  mountContainer.style.left = '-9999px';
  mountContainer.style.top = '0';
  mountContainer.style.zIndex = '-9999';

  // SINGLE A4 PAGE CONTAINER
  const page = document.createElement('div');
  page.style.width = '794px';
  page.style.minHeight = '1123px';
  page.style.backgroundColor = '#ffffff';
  page.style.color = '#0f172a';
  page.style.fontFamily = "'Poppins', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  page.style.padding = '24px 28px';
  page.style.boxSizing = 'border-box';

  page.innerHTML = `
    <!-- Top Accent Bar -->
    <div style="height: 4px; background: #0f172a; border-radius: 2px; margin-bottom: 12px;"></div>

    <!-- Header Section with Dynamic Business Profile -->
    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px;">
      <div style="display: flex; align-items: center; gap: 12px;">
        <!-- Logo Emblem -->
        <div style="width: 54px; height: 54px; border-radius: 12px; background: #0f172a; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 8px rgba(15,23,42,0.15); overflow: hidden; flex-shrink: 0;">
          ${logoUrl ? `<img src="${logoUrl}" style="width: 100%; height: 100%; object-fit: contain;" alt="Dairy Logo" />` : `
          <svg viewBox="0 0 100 100" width="40" height="40">
            <path d="M50 15 C35 35 25 50 25 65 C25 80 36 90 50 90 C64 90 75 80 75 65 C75 50 65 35 50 15 Z" fill="#ffffff" />
            <circle cx="43" cy="62" r="4.5" fill="#166534" />
          </svg>`}
        </div>
        <div>
          <div style="font-size: 10px; font-weight: 700; letter-spacing: 1px; color: #64748b; margin-bottom: 1px;">॥ श्री सद्गुरू कृपा ॥</div>
          <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #0f172a; letter-spacing: -0.5px; line-height: 1.1;">${dairyName}</h1>
          <div style="font-size: 15px; font-weight: 800; color: #166534; margin-top: 1px; letter-spacing: 0.3px;">${marathiDairyName}</div>
          <!-- Prominent Marathi Slogan (Readable standard font) -->
          <div style="font-size: 10.5px; font-weight: 700; color: #475569; margin-top: 2px; letter-spacing: 0.1px;">
            विश्वास आणि गुणवत्तेचे प्रतीक • शुद्ध, सकस आणि ताजे दूध थेट तुमच्या दारी!
          </div>
          <div style="font-size: 10px; color: #334155; margin-top: 3px; line-height: 1.3;">
            ${dairyPhone ? `<span>संपर्क: <strong>${dairyPhone}</strong></span>` : ''}
            ${dairyWhatsApp && dairyWhatsApp !== dairyPhone ? `<span style="margin-left: 8px;">WhatsApp: <strong>${dairyWhatsApp}</strong></span>` : ''}
            ${dairyEmail ? `<span style="margin-left: 8px;">Email: <strong>${dairyEmail}</strong></span>` : ''}
            ${dairyAddress ? `<span style="margin-left: 8px;">पत्ता: <strong>${dairyAddress}</strong></span>` : ''}
          </div>
        </div>
      </div>

      <!-- Invoice Meta Box -->
      <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 12px; text-align: right; min-width: 170px;">
        <div style="font-size: 9.5px; font-weight: 800; color: #166534; text-transform: uppercase; letter-spacing: 0.5px;">MILK BILL / पावती</div>
        <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; margin-top: 2px; font-family: monospace;">${bill.billNumber || 'BILL-' + bill.customerId}</div>
        <div style="font-size: 10.5px; color: #334155; margin-top: 2px;">महिना: <strong>${monthLabel}</strong></div>
        <div style="font-size: 9.5px; color: #64748b; margin-top: 1px;">तारीख: ${billDate}</div>
      </div>
    </div>

    <!-- Customer Details Card -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <div style="font-size: 9.5px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px;">BILLED TO (ग्राहक माहिती):</div>
        <div style="font-size: 14.5px; font-weight: 800; color: #0f172a; margin-top: 1px;">
          ${bill.customerName || 'Customer'}
          <span style="font-size: 10.5px; font-weight: 700; background-color: #e0f2fe; color: #0369a1; padding: 1.5px 6px; border-radius: 4px; margin-left: 6px;">
            ग्राहक क्र. #${bill.customerId}
          </span>
        </div>
        <div style="font-size: 10.5px; color: #475569; margin-top: 2px;">
          मोबाईल / WhatsApp: <strong>${bill.customerMobile || bill.whatsappNumber || 'N/A'}</strong>
          ${bill.customerAddress ? `<span style="margin-left: 10px; color: #64748b;">पत्ता: ${bill.customerAddress}</span>` : ''}
        </div>
      </div>

      <div style="text-align: right;">
        <span style="display: inline-block; font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 6px; ${
          isBoth
            ? 'background-color: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0;'
            : isBuffOnly
            ? 'background-color: #faf5ff; color: #6b21a8; border: 1px solid #e9d5ff;'
            : 'background-color: #fffbeb; color: #92400e; border: 1px solid #fde68a;'
        }">
          ${isBoth ? 'दोन्ही (गाय व म्हैस दूध)' : isBuffOnly ? 'म्हैस दूध (Buffalo Only)' : 'गाय दूध (Cow Only)'}
        </span>
      </div>
    </div>

    <!-- DAILY MILK DETAILS: THREE SIDE-BY-SIDE COLUMNS (Compact Tabular Format) -->
    <div style="margin-bottom: 12px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
        <div style="font-size: 11px; font-weight: 800; color: #0f172a; text-transform: uppercase;">
          📋 दैनिक दूध नोंद तपशील (Daily Milk Details - ३ विभाग समोरासमोर)
        </div>
        <div style="font-size: 10px; color: #64748b; font-weight: 600;">
          एकूण मासिक दूध नोंद: <strong style="color: #047857;">${totalLitres.toFixed(1)} L</strong>
        </div>
      </div>

      <!-- 3 Side-by-Side Vertical Columns Container -->
      <div style="display: flex; gap: 7px; justify-content: space-between;">
        ${col1Html}
        ${col2Html}
        ${col3Html}
      </div>
    </div>

    <!-- MILK SUPPLY SUMMARY TABLE (Cow & Buffalo on completely separate lines) -->
    <div style="margin-bottom: 10px;">
      <div style="font-size: 11px; font-weight: 800; color: #0f172a; text-transform: uppercase; margin-bottom: 4px;">
        🥛 मासिक दूध पुरवठा तपशील (Milk Supply Summary)
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 10.5px; border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden;">
        <thead>
          <tr style="background-color: #0f172a; color: #ffffff;">
            <th style="padding: 5px 8px; text-align: center; width: 35px;">क्र.</th>
            <th style="padding: 5px 8px; text-align: left;">दूध प्रकार (Milk Type)</th>
            <th style="padding: 5px 8px; text-align: center; width: 110px;">एकूण प्रमाण</th>
            <th style="padding: 5px 8px; text-align: right; width: 85px;">दर (Rate)</th>
            <th style="padding: 5px 8px; text-align: right; width: 95px;">रक्कम (Amount)</th>
          </tr>
        </thead>
        <tbody>
          ${milkSummaryRowsHtml}
        </tbody>
      </table>
    </div>

    <!-- OTHER PRODUCTS DETAILS TABLE (if any products exist) -->
    ${otherProductsSectionHtml}

    <!-- PAYMENT DETAILS & GRAND TOTAL (Side-by-side compact card) -->
    <div style="display: flex; justify-content: space-between; align-items: stretch; gap: 12px; margin-bottom: 10px;">
      <!-- Left: QR Code & Payment Information -->
      <div style="flex: 1; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; display: flex; gap: 12px; align-items: center;">
        ${
          qrData?.dataUrl
            ? `<div style="text-align: center; background: #ffffff; padding: 4px; border: 1px solid #cbd5e1; border-radius: 6px;">
                <img src="${qrData.dataUrl}" style="width: 78px; height: 78px; display: block;" alt="Payment QR" />
                <div style="font-size: 8px; font-weight: 800; color: #475569; margin-top: 2px;">SCAN & PAY</div>
              </div>`
            : ''
        }
        <div style="flex: 1;">
          <div style="font-size: 10.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; margin-bottom: 2px;">
            📲 पेमेंट तपशील (Payment Details)
          </div>
          <div style="font-size: 10px; color: #334155; margin-bottom: 2px;">
            खाते नाव: <strong>${qrName}</strong>
          </div>
          <div style="font-size: 11px; color: #166534; font-weight: 700; margin-bottom: 3px; word-break: break-all;">
            UPI ID: ${upiId}
          </div>
          <div style="font-size: 9px; color: #64748b; line-height: 1.3;">
            Google Pay, PhonePe, Paytm अथवा इतर कोणत्याही UPI ॲपवरून स्कॅन करून बिल भरावे.
          </div>
        </div>
      </div>

      <!-- Right: Grand Total Breakdown Box (NO Paid or Balance displayed) -->
      <div style="width: 270px; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 12px; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 10px; color: #475569; space-y-1">
          <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
            <span>दूध खरेदी रक्कम:</span>
            <span style="font-weight: 700; color: #0f172a;">₹${milkAmount.toFixed(2)}</span>
          </div>

          ${
            productAmount > 0
              ? `<div style="display: flex; justify-content: space-between; margin-bottom: 2px; color: #0284c7;">
                  <span>इतर दुग्धजन्य पदार्थ:</span>
                  <span style="font-weight: 700;">₹${productAmount.toFixed(2)}</span>
                </div>`
              : ''
          }

          ${
            bill.previousBalance > 0
              ? `<div style="display: flex; justify-content: space-between; margin-bottom: 2px; color: #dc2626;">
                  <span>मागील बाकी (Prev Balance):</span>
                  <span style="font-weight: 700;">₹${bill.previousBalance.toFixed(2)}</span>
                </div>`
              : ''
          }

          ${
            bill.otherCharges > 0
              ? `<div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
                  <span>इतर आकार:</span>
                  <span style="font-weight: 700;">₹${bill.otherCharges.toFixed(2)}</span>
                </div>`
              : ''
          }

          ${
            bill.discount > 0
              ? `<div style="display: flex; justify-content: space-between; margin-bottom: 2px; color: #166534;">
                  <span>सूट (Discount):</span>
                  <span style="font-weight: 700;">-₹${bill.discount.toFixed(2)}</span>
                </div>`
              : ''
          }
        </div>

        <!-- Highlighted Total Payable Amount -->
        <div style="background: #0f172a; color: #ffffff; border-radius: 6px; padding: 6px 10px; text-align: center; margin-top: 6px;">
          <div style="font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8;">
            एकूण देय रक्कम (Total Bill Amount)
          </div>
          <div style="font-size: 18px; font-weight: 900; color: #38bdf8; margin-top: 1px;">
            ₹${finalAmount.toFixed(2)}
          </div>
        </div>
      </div>
    </div>

    <!-- Single Page Footer Note -->
    <div style="border-top: 1px solid #cbd5e1; padding-top: 8px;">
      <!-- Signature Row -->
      <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 8px;">
        <div style="text-align: center; min-width: 160px;">
          <div style="border-bottom: 1px solid #94a3b8; height: 36px; margin-bottom: 4px;"></div>
          <div style="font-size: 9px; font-weight: 700; color: #475569;">ग्राहकाची सही (Customer Signature)</div>
        </div>
        <div style="text-align: center; font-size: 9px; color: #94a3b8; padding: 0 8px;">
          ${dairyName}<br/>${marathiDairyName}
        </div>
        <div style="text-align: center; min-width: 160px;">
          <div style="border-bottom: 1px solid #94a3b8; height: 36px; margin-bottom: 4px;"></div>
          <div style="font-size: 9px; font-weight: 700; color: #475569;">अधिकृत सही (Authorized Signature)</div>
        </div>
      </div>
      <!-- Footer Text -->
      <div style="text-align: center; color: #64748b; font-size: 9.5px; line-height: 1.35;">
        <div style="font-weight: 700; color: #166534;">
          ${marathiDairyName}वर विश्वास ठेवल्याबद्दल मनापासून धन्यवाद! 🙏 ताजे दूध, विश्वास आणि गुणवत्ता!
        </div>
        <div style="margin-top: 1px; color: #94a3b8;">
          ही अधिकृत संगणकीय पावती असून स्वाक्षरीची आवश्यकता नाही.
        </div>
      </div>
    </div>
  `;

  mountContainer.appendChild(page);
  document.body.appendChild(mountContainer);

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    // Render Single A4 Page
    const canvas = await html2canvas(page, {
      scale: 2, // 2x scale for 300 DPI high resolution
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    const img = canvas.toDataURL('image/jpeg', 0.95);
    pdf.addImage(img, 'JPEG', 0, 0, 210, 297);

    return pdf;
  } finally {
    if (mountContainer.parentNode) {
      mountContainer.parentNode.removeChild(mountContainer);
    }
  }
};
