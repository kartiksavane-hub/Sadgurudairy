import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

const escapeHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Load an image URL (including .svg or data: URL) and rasterize it to a PNG dataUrl
 * so jsPDF can embed it reliably without html2canvas image-taint issues.
 */
const loadImageAsPngDataUrl = (src, sizePx = 240) => {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = setTimeout(() => resolve(null), 3000);
    img.onload = () => {
      clearTimeout(timer);
      try {
        const w = img.naturalWidth || sizePx;
        const h = img.naturalHeight || sizePx;
        const canvas = document.createElement('canvas');
        canvas.width = sizePx;
        canvas.height = sizePx;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sizePx, sizePx);
        const scale = Math.min(sizePx / w, sizePx / h);
        const drawW = w * scale;
        const drawH = h * scale;
        ctx.drawImage(img, (sizePx - drawW) / 2, (sizePx - drawH) / 2, drawW, drawH);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(src.startsWith('data:image/png') ? src : null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
};

/**
 * Generate a professional, print-ready A4 PDF Invoice for Sadguru Dairy.
 *
 * Typography & Layout Rules:
 * - Standard readable font: Arial, Helvetica, Noto Sans Devanagari (for Marathi)
 * - Pure black (#000000) text ONLY on pure white (#ffffff) background
 * - Crisp black borders and CSS Grid fixed-layout alignment (avoids html2canvas <td> baseline bugs)
 * - Preserves dynamic Settings business profile + Proprietor (Shailesh Ramesh Savane)
 * - Separate Cow Milk and Buffalo Milk lines + Other Products table
 * - Handles 28, 29, 30, and 31 day months cleanly
 * - Customer-facing privacy: NO Paid Amount or Balance Due fields
 *
 * @param {Object} bill - Bill document
 * @param {Object} qrData - Selected QR code data ({ dataUrl, upiId, name, slot })
 * @param {Object} dairySettings - Dairy settings (phone, address, ownerName, etc.)
 * @returns {Promise<jsPDF>} Generated jsPDF document
 */
export const generateSadguruInvoicePdf = async (bill, qrData = null, dairySettings = {}) => {
  const monthNamesMarathi = [
    'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
    'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
  ];
  const monthNamesEnglish = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const monthNum = Math.min(12, Math.max(1, Number(bill.month) || 1));
  const yearNum = Number(bill.year) || new Date().getFullYear();
  const monthIdx = monthNum - 1;
  const monthLabel = `${monthNamesMarathi[monthIdx]} (${monthNamesEnglish[monthIdx]}) ${yearNum}`;
  const billDate = new Date(bill.billDate || Date.now()).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const cowLitresVal = Number(bill.cowMilkLitres || 0);
  const buffLitresVal = Number(bill.buffaloLitres || 0);
  const isBoth = bill.milkType === 'B' || (cowLitresVal > 0 && buffLitresVal > 0);
  const isBuffOnly = bill.milkType === 'M' && !(cowLitresVal > 0);
  const isCowOnly = !isBoth && !isBuffOnly;

  const cowQty =
    bill.cowMilkLitres !== undefined
      ? Number(bill.cowMilkLitres)
      : isBuffOnly
      ? 0
      : Number(bill.totalLitres || 0);
  const cowRate = Number(bill.cowMilkRate || bill.milkRate || 60);
  const cowAmt =
    bill.cowMilkAmount !== undefined ? Number(bill.cowMilkAmount) : Number((cowQty * cowRate).toFixed(2));

  const buffQty =
    bill.buffaloLitres !== undefined
      ? Number(bill.buffaloLitres)
      : isBuffOnly
      ? Number(bill.totalLitres || 0)
      : 0;
  const buffRate = Number(bill.buffaloRate || 75);
  const buffAmt =
    bill.buffaloAmount !== undefined ? Number(bill.buffaloAmount) : Number((buffQty * buffRate).toFixed(2));

  const totalLitres =
    bill.totalLitres !== undefined ? Number(bill.totalLitres) : Number((cowQty + buffQty).toFixed(2));
  const milkAmount =
    bill.milkAmount !== undefined ? Number(bill.milkAmount) : Number((cowAmt + buffAmt).toFixed(2));
  const productAmount = Number(bill.productAmount || 0);
  const prevBalance = Number(bill.previousBalance || 0);
  const otherCharges = Number(bill.otherCharges || 0);
  const discount = Number(bill.discount || 0);
  const finalAmount =
    bill.finalAmount !== undefined
      ? Number(bill.finalAmount)
      : Number((milkAmount + productAmount + prevBalance + otherCharges - discount).toFixed(2));

  // Dynamic Business Profile (historical protection for finalized paid bills; latest Settings otherwise)
  const profile = bill.businessProfile || {};
  const isFinalized = bill.status === 'paid' && profile.phone;
  const dairyName =
    isFinalized && profile.dairyName
      ? profile.dairyName
      : dairySettings.dairyName || profile.dairyName || 'SADGURU DAIRY';
  const marathiDairyName =
    isFinalized && profile.marathiDairyName
      ? profile.marathiDairyName
      : dairySettings.marathiDairyName || profile.marathiDairyName || 'सद्गुरू डेअरी';
  const rawOwnerName =
    isFinalized && profile.ownerName
      ? profile.ownerName
      : dairySettings.ownerName || profile.ownerName || '';
  const ownerName =
    !rawOwnerName || rawOwnerName === 'Sadguru Dairy Management'
      ? 'Shailesh Ramesh Savane'
      : rawOwnerName;
  const dairyPhone =
    isFinalized && profile.phone ? profile.phone : dairySettings.phone || profile.phone || '';
  const dairyWhatsApp =
    isFinalized && profile.whatsappPhone
      ? profile.whatsappPhone
      : dairySettings.whatsappPhone || profile.whatsappPhone || dairyPhone;
  const dairyAddress =
    isFinalized && profile.address
      ? profile.address
      : dairySettings.address || profile.address || '';
  const dairyEmail =
    isFinalized && profile.email ? profile.email : dairySettings.email || profile.email || '';
  const upiId =
    qrData?.upiId ||
    (isFinalized && profile.upiId
      ? profile.upiId
      : dairySettings.upiId || profile.upiId || 'sadgurudairy@okaxis');
  const logoUrl =
    isFinalized && profile.logoUrl
      ? profile.logoUrl
      : dairySettings.logoUrl || profile.logoUrl || '/logo.svg';
  const qrName =
    qrData?.name ||
    (bill.selectedQRCode === 'QR2' ? `${dairyName} Secondary UPI` : `${dairyName} Primary UPI`);

  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const maxRowsPerCol = Math.max(10, daysInMonth - 20);

  const dailyRecords =
    bill.dailyMilkBreakdown && bill.dailyMilkBreakdown.length > 0
      ? bill.dailyMilkBreakdown
      : Array.from({ length: daysInMonth }, (_, i) => ({
          day: i + 1,
          date: `${String(i + 1).padStart(2, '0')}/${String(monthNum).padStart(2, '0')}/${yearNum}`,
          cowLitres: isBuffOnly ? 0 : cowQty > 0 ? Number((cowQty / daysInMonth).toFixed(2)) : 0,
          buffaloLitres: isCowOnly ? 0 : buffQty > 0 ? Number((buffQty / daysInMonth).toFixed(2)) : 0,
          totalLitres: totalLitres > 0 ? Number((totalLitres / daysInMonth).toFixed(2)) : 0,
        }));

  // Pre-rasterize logo & QR images to PNG so they always render crisply in PDF
  const [logoPngUrl, qrPngUrl] = await Promise.all([
    loadImageAsPngDataUrl(logoUrl, 200),
    qrData?.dataUrl ? loadImageAsPngDataUrl(qrData.dataUrl, 240) : Promise.resolve(null),
  ]);

  const gCell =
    'box-sizing: border-box; border-right: 1px solid #000000; border-bottom: 1px solid #000000; padding: 6px 7px; color: #000000; background-color: #ffffff; display: flex; align-items: center; line-height: 1.35; word-wrap: break-word; overflow-wrap: anywhere;';

  // Milk Summary Rows (Cow & Buffalo on separate lines)
  let milkSummaryRowsHtml = '';
  const summaryGridCols = '7% 43% 18% 15% 17%';
  if (cowQty > 0 || isCowOnly || isBoth) {
    milkSummaryRowsHtml += `
      <div style="display: grid; grid-template-columns: ${summaryGridCols}; font-size: 9.5px; font-weight: 400;">
        <div style="${gCell} justify-content: center;">1</div>
        <div style="${gCell} justify-content: flex-start;">गाय दूध पुरवठा (Cow Milk)</div>
        <div style="${gCell} justify-content: flex-end;">${cowQty.toFixed(2)} L</div>
        <div style="${gCell} justify-content: flex-end;">₹${cowRate.toFixed(2)}</div>
        <div style="${gCell} border-right: none; justify-content: flex-end;">₹${cowAmt.toFixed(2)}</div>
      </div>
    `;
  }
  if (buffQty > 0 || isBuffOnly || isBoth) {
    const sr = cowQty > 0 || isCowOnly || isBoth ? 2 : 1;
    milkSummaryRowsHtml += `
      <div style="display: grid; grid-template-columns: ${summaryGridCols}; font-size: 9.5px; font-weight: 400;">
        <div style="${gCell} justify-content: center;">${sr}</div>
        <div style="${gCell} justify-content: flex-start;">म्हैस दूध पुरवठा (Buffalo Milk)</div>
        <div style="${gCell} justify-content: flex-end;">${buffQty.toFixed(2)} L</div>
        <div style="${gCell} justify-content: flex-end;">₹${buffRate.toFixed(2)}</div>
        <div style="${gCell} border-right: none; justify-content: flex-end;">₹${buffAmt.toFixed(2)}</div>
      </div>
    `;
  }
  milkSummaryRowsHtml += `
    <div style="display: grid; grid-template-columns: ${summaryGridCols}; font-size: 10px; font-weight: 700; border-top: 0.5px solid #000000;">
      <div style="${gCell} border-bottom: none; justify-content: center;">-</div>
      <div style="${gCell} border-bottom: none; justify-content: flex-start;">एकूण दूध (Total Milk)</div>
      <div style="${gCell} border-bottom: none; justify-content: flex-end;">${totalLitres.toFixed(2)} L</div>
      <div style="${gCell} border-bottom: none; justify-content: flex-end;">-</div>
      <div style="${gCell} border-bottom: none; border-right: none; justify-content: flex-end;">₹${milkAmount.toFixed(2)}</div>
    </div>
  `;

  // Other Products Section
  let otherProductsSectionHtml = '';
  if (bill.productItems && bill.productItems.length > 0) {
    const prodGridCols = '7% 14% 35% 16% 13% 15%';
    let pRows = '';
    bill.productItems.forEach((p, idx) => {
      const pDateRaw = p.date || p.deliveryDate;
      const pDate = pDateRaw
        ? new Date(pDateRaw).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
        : '-';
      const pName = escapeHtml(p.productName || p.name || 'दुग्धजन्य उत्पादन');
      const pQty = Number(p.quantity || 0);
      const pUnit = escapeHtml(p.unit || 'नग');
      const pRate = Number(p.unitPrice ?? p.rate ?? 0);
      const pTotal = Number(p.totalAmount ?? p.amount ?? 0);
      const isLast = idx === bill.productItems.length - 1;
      const bBottom = isLast ? 'border-bottom: none;' : '';

      pRows += `
        <div style="display: grid; grid-template-columns: ${prodGridCols}; font-size: 9.5px; font-weight: 400;">
          <div style="${gCell} ${bBottom} justify-content: center;">${idx + 1}</div>
          <div style="${gCell} ${bBottom} justify-content: flex-start;">${escapeHtml(pDate)}</div>
          <div style="${gCell} ${bBottom} justify-content: flex-start;">${pName}</div>
          <div style="${gCell} ${bBottom} justify-content: center;">${pQty} ${pUnit}</div>
          <div style="${gCell} ${bBottom} justify-content: flex-end;">₹${pRate.toFixed(2)}</div>
          <div style="${gCell} ${bBottom} border-right: none; justify-content: flex-end;">₹${pTotal.toFixed(2)}</div>
        </div>
      `;
    });

    otherProductsSectionHtml = `
      <div style="margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px; color: #000000;">
          <div style="font-size: 10.5px; font-weight: 700;">इतर दुग्धजन्य पदार्थ तपशील (Other Products)</div>
          <div style="font-size: 10px; font-weight: 700;">एकूण इतर पदार्थ: ₹${productAmount.toFixed(2)}</div>
        </div>
        <div style="border: 1px solid #000000; background-color: #ffffff;">
          <div style="display: grid; grid-template-columns: ${prodGridCols}; font-size: 9.5px; font-weight: 700; border-bottom: 0.5px solid #000000;">
            <div style="${gCell} justify-content: center;">क्र.</div>
            <div style="${gCell} justify-content: flex-start;">तारीख</div>
            <div style="${gCell} justify-content: flex-start;">उत्पादन (Product)</div>
            <div style="${gCell} justify-content: center;">प्रमाण</div>
            <div style="${gCell} justify-content: flex-end;">दर</div>
            <div style="${gCell} border-right: none; justify-content: flex-end;">रक्कम</div>
          </div>
          ${pRows}
        </div>
      </div>
    `;
  }

  // Build one vertical 10/11-day column using CSS Grid (crisp vertical alignment, no <td> bugs)
  const build10DayColumn = (startDay, endDay, title) => {
    const dCell =
      'box-sizing: border-box; border-right: 1px solid #000000; border-bottom: 1px solid #000000; padding: 3.5px 5px; color: #000000; background-color: #ffffff; display: flex; align-items: center; line-height: 1.35; min-height: 20px;';
    const colsTemplate = isBoth ? '20% 26% 26% 28%' : '38% 62%';

    let rowsHtml = '';
    let subCow = 0;
    let subBuff = 0;
    let subTotal = 0;

    for (let d = startDay; d <= endDay; d++) {
      const entry = dailyRecords.find((r) => Number(r.day) === d) || {
        day: d,
        cowLitres: 0,
        buffaloLitres: 0,
        totalLitres: 0,
      };

      const cL = Number(entry.cowLitres || 0);
      const bL = Number(entry.buffaloLitres || 0);
      const tL = Number(entry.totalLitres || cL + bL);

      subCow += cL;
      subBuff += bL;
      subTotal += tL;

      const dayStr = String(d).padStart(2, '0');
      if (isBoth) {
        rowsHtml += `
          <div style="display: grid; grid-template-columns: ${colsTemplate}; font-size: 9px; font-weight: 400;">
            <div style="${dCell} justify-content: center;">${dayStr}</div>
            <div style="${dCell} justify-content: flex-end;">${cL > 0 ? cL.toFixed(1) : '-'}</div>
            <div style="${dCell} justify-content: flex-end;">${bL > 0 ? bL.toFixed(1) : '-'}</div>
            <div style="${dCell} border-right: none; justify-content: flex-end;">${tL > 0 ? tL.toFixed(1) : '-'}</div>
          </div>
        `;
      } else {
        const val = isCowOnly ? cL : bL;
        rowsHtml += `
          <div style="display: grid; grid-template-columns: ${colsTemplate}; font-size: 9px; font-weight: 400;">
            <div style="${dCell} justify-content: center;">${dayStr}</div>
            <div style="${dCell} border-right: none; justify-content: flex-end; padding-right: 8px;">${val > 0 ? val.toFixed(1) + ' L' : '-'}</div>
          </div>
        `;
      }
    }

    // Pad rows so all 3 side-by-side columns always align to exact same bottom line
    const rowsCount = endDay - startDay + 1;
    if (rowsCount < maxRowsPerCol) {
      const padCount = maxRowsPerCol - rowsCount;
      for (let p = 0; p < padCount; p++) {
        rowsHtml += `
          <div style="display: grid; grid-template-columns: 100%; font-size: 9px; font-weight: 400;">
            <div style="${dCell} border-right: none; justify-content: center;">&nbsp;</div>
          </div>
        `;
      }
    }

    const colHeaderHtml = isBoth
      ? `
        <div style="display: grid; grid-template-columns: ${colsTemplate}; font-size: 9px; font-weight: 700; border-bottom: 0.5px solid #000000;">
          <div style="${dCell} justify-content: center;">दि.</div>
          <div style="${dCell} justify-content: flex-end;">गाय</div>
          <div style="${dCell} justify-content: flex-end;">म्हैस</div>
          <div style="${dCell} border-right: none; justify-content: flex-end;">एकूण</div>
        </div>
      `
      : `
        <div style="display: grid; grid-template-columns: ${colsTemplate}; font-size: 9px; font-weight: 700; border-bottom: 0.5px solid #000000;">
          <div style="${dCell} justify-content: center;">दिनांक</div>
          <div style="${dCell} border-right: none; justify-content: flex-end; padding-right: 8px;">${isCowOnly ? 'गाय दूध (L)' : 'म्हैस दूध (L)'}</div>
        </div>
      `;

    const subTotalHtml = isBoth
      ? `
        <div style="display: grid; grid-template-columns: ${colsTemplate}; font-size: 9px; font-weight: 700; border-top: 0.5px solid #000000;">
          <div style="${dCell} border-bottom: none; justify-content: center;">उप</div>
          <div style="${dCell} border-bottom: none; justify-content: flex-end;">${subCow > 0 ? subCow.toFixed(1) : '-'}</div>
          <div style="${dCell} border-bottom: none; justify-content: flex-end;">${subBuff > 0 ? subBuff.toFixed(1) : '-'}</div>
          <div style="${dCell} border-bottom: none; border-right: none; justify-content: flex-end;">${subTotal.toFixed(1)}</div>
        </div>
      `
      : `
        <div style="display: grid; grid-template-columns: ${colsTemplate}; font-size: 9px; font-weight: 700; border-top: 0.5px solid #000000;">
          <div style="${dCell} border-bottom: none; justify-content: center;">उप-एकूण</div>
          <div style="${dCell} border-bottom: none; border-right: none; justify-content: flex-end; padding-right: 8px;">${subTotal.toFixed(1)} L</div>
        </div>
      `;

    return `
      <div style="border: 1px solid #000000; background-color: #ffffff; box-sizing: border-box;">
        <div style="border-bottom: 1px solid #000000; padding: 4px 5px; font-size: 9.5px; font-weight: 700; color: #000000; text-align: center; line-height: 1.3;">
          ${escapeHtml(title)}
        </div>
        ${colHeaderHtml}
        ${rowsHtml}
        ${subTotalHtml}
      </div>
    `;
  };

  const col1Html = build10DayColumn(1, 10, 'दिवस १ ते १० (Day 1–10)');
  const col2Html = build10DayColumn(11, 20, 'दिवस ११ ते २० (Day 11–20)');
  const col3Html = build10DayColumn(21, daysInMonth, `दिवस २१ ते ${daysInMonth} (Day 21–${daysInMonth})`);

  // Dynamic contact line from Settings
  const contactParts = [];
  if (dairyPhone) contactParts.push(`संपर्क: ${escapeHtml(dairyPhone)}`);
  if (dairyWhatsApp && dairyWhatsApp !== dairyPhone) {
    contactParts.push(`WhatsApp: ${escapeHtml(dairyWhatsApp)}`);
  }
  if (dairyEmail) contactParts.push(`Email: ${escapeHtml(dairyEmail)}`);
  const contactLineHtml = contactParts.join('  |  ');

  const milkTypeLabel = isBoth
    ? 'दोन्ही (गाय व म्हैस दूध)'
    : isBuffOnly
    ? 'म्हैस दूध (Buffalo Only)'
    : 'गाय दूध (Cow Only)';

  const mountContainer = document.createElement('div');
  mountContainer.style.position = 'fixed';
  mountContainer.style.left = '-9999px';
  mountContainer.style.top = '0';
  mountContainer.style.zIndex = '-9999';

  const page = document.createElement('div');
  page.style.width = '794px';
  page.style.minHeight = '1123px';
  page.style.backgroundColor = '#ffffff';
  page.style.color = '#000000';
  page.style.fontFamily = "Arial, Helvetica, 'Noto Sans Devanagari', sans-serif";
  page.style.padding = '22px 26px';
  page.style.boxSizing = 'border-box';
  page.style.lineHeight = '1.35';

  const metaCell =
    'box-sizing: border-box; padding: 5px 7px; color: #000000; background-color: #ffffff; display: flex; align-items: center; line-height: 1.35;';

  page.innerHTML = `
    <!-- Top Rule -->
    <div style="border-top: 2.5px solid #000000; margin-bottom: 10px;"></div>

    <!-- Header Section -->
    <div style="display: grid; grid-template-columns: 67% 33%; gap: 0; align-items: start; padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1.5px solid #000000;">
      <div style="display: flex; align-items: flex-start; gap: 10px; padding-right: 10px;">
        <!-- Logo Box (PNG embedded cleanly via pdf.addImage after render) -->
        <div id="invoice-logo-slot" style="width: 54px; height: 54px; border: 1px solid #000000; background-color: #ffffff; flex-shrink: 0; box-sizing: border-box;"></div>

        <div style="flex: 1; min-width: 0; color: #000000;">
          <div style="font-size: 9.5px; font-weight: 400; color: #000000; line-height: 1.25;">॥ श्री सद्गुरू कृपा ॥</div>
          <div style="font-size: 20px; font-weight: 700; color: #000000; line-height: 1.2; letter-spacing: 0.3px; margin-top: 1px;">${escapeHtml(dairyName)}</div>
          <div style="font-size: 13.5px; font-weight: 700; color: #000000; line-height: 1.35; margin-top: 1px;">${escapeHtml(marathiDairyName)}</div>
          <div style="font-size: 10px; font-weight: 700; color: #000000; line-height: 1.3; margin-top: 2px;">
            Proprietor: ${escapeHtml(ownerName)}
          </div>
          <div style="font-size: 9.5px; font-weight: 400; color: #000000; line-height: 1.35; margin-top: 2px;">
            विश्वास आणि गुणवत्तेचे प्रतीक • शुद्ध, सकस आणि ताजे दूध थेट तुमच्या दारी!
          </div>
          ${
            contactLineHtml
              ? `<div style="font-size: 9.5px; font-weight: 400; color: #000000; line-height: 1.35; margin-top: 3px; word-wrap: break-word; overflow-wrap: anywhere;">${contactLineHtml}</div>`
              : ''
          }
          ${
            dairyAddress
              ? `<div style="font-size: 9.5px; font-weight: 400; color: #000000; line-height: 1.35; margin-top: 1px; word-wrap: break-word; overflow-wrap: anywhere;">पत्ता: ${escapeHtml(dairyAddress)}</div>`
              : ''
          }
        </div>
      </div>

      <!-- Invoice Meta Box -->
      <div style="border: 1.5px solid #000000; background-color: #ffffff; box-sizing: border-box;">
        <div style="padding: 5px 7px; font-size: 10px; font-weight: 700; color: #000000; text-align: center; border-bottom: 1px solid #000000; line-height: 1.3;">
          MILK BILL / दूध पावती
        </div>
        <div style="display: grid; grid-template-columns: 34% 66%; border-bottom: 1px solid #000000; font-size: 9.5px;">
          <div style="${metaCell} font-weight: 400;">Bill No:</div>
          <div style="${metaCell} font-weight: 700; justify-content: flex-end; text-align: right; word-break: break-word;">${escapeHtml(bill.billNumber || 'BILL-' + bill.customerId)}</div>
        </div>
        <div style="display: grid; grid-template-columns: 34% 66%; border-bottom: 1px solid #000000; font-size: 9px;">
          <div style="${metaCell} font-weight: 400;">Month:</div>
          <div style="${metaCell} font-weight: 400; justify-content: flex-end; text-align: right;">${escapeHtml(monthLabel)}</div>
        </div>
        <div style="display: grid; grid-template-columns: 34% 66%; font-size: 9px;">
          <div style="${metaCell} font-weight: 400;">Date:</div>
          <div style="${metaCell} font-weight: 400; justify-content: flex-end; text-align: right;">${escapeHtml(billDate)}</div>
        </div>
      </div>
    </div>

    <!-- Customer Details Box -->
    <div style="display: grid; grid-template-columns: 72% 28%; border: 1px solid #000000; margin-bottom: 10px; background-color: #ffffff;">
      <div style="padding: 7px 10px; color: #000000; word-wrap: break-word; overflow-wrap: anywhere;">
        <div style="font-size: 9px; font-weight: 700; color: #000000; letter-spacing: 0.3px;">BILLED TO (ग्राहक माहिती):</div>
        <div style="font-size: 13px; font-weight: 700; color: #000000; margin-top: 2px; line-height: 1.35;">
          ${escapeHtml(bill.customerName || 'Customer')}
          <span style="font-size: 10px; font-weight: 700; margin-left: 6px;">(ग्राहक क्र. #${escapeHtml(bill.customerId)})</span>
        </div>
        <div style="font-size: 9.5px; font-weight: 400; color: #000000; margin-top: 2px; line-height: 1.35;">
          मोबाईल / WhatsApp: ${escapeHtml(bill.customerMobile || bill.whatsappNumber || 'N/A')}
        </div>
        ${
          bill.customerAddress
            ? `<div style="font-size: 9.5px; font-weight: 400; color: #000000; margin-top: 1px; line-height: 1.35;">पत्ता: ${escapeHtml(bill.customerAddress)}</div>`
            : ''
        }
      </div>
      <div style="padding: 7px 10px; border-left: 1px solid #000000; color: #000000; display: flex; flex-direction: column; justify-content: center; align-items: flex-end; text-align: right;">
        <div style="font-size: 9px; font-weight: 400; color: #000000; line-height: 1.3;">दूध प्रकार (Milk Type)</div>
        <div style="font-size: 10px; font-weight: 700; color: #000000; margin-top: 2px; line-height: 1.35;">${escapeHtml(milkTypeLabel)}</div>
      </div>
    </div>

    <!-- Daily Milk Details: Three Side-by-Side Equal Columns -->
    <div style="margin-bottom: 10px;">
      <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 4px; color: #000000;">
        <div style="font-size: 10.5px; font-weight: 700;">दैनिक दूध नोंद तपशील (Daily Milk Details)</div>
        <div style="font-size: 10px; font-weight: 700;">एकूण मासिक दूध: ${totalLitres.toFixed(1)} L</div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; align-items: start;">
        ${col1Html}
        ${col2Html}
        ${col3Html}
      </div>
    </div>

    <!-- Milk Supply Summary Table -->
    <div style="margin-bottom: 10px;">
      <div style="font-size: 10.5px; font-weight: 700; color: #000000; margin-bottom: 4px;">
        मासिक दूध पुरवठा तपशील (Milk Supply Summary)
      </div>
      <div style="border: 1px solid #000000; background-color: #ffffff;">
        <div style="display: grid; grid-template-columns: ${summaryGridCols}; font-size: 9.5px; font-weight: 700; border-bottom: 0.5px solid #000000;">
          <div style="${gCell} justify-content: center;">क्र.</div>
          <div style="${gCell} justify-content: flex-start;">दूध प्रकार (Milk Type)</div>
          <div style="${gCell} justify-content: flex-end;">एकूण प्रमाण</div>
          <div style="${gCell} justify-content: flex-end;">दर (Rate)</div>
          <div style="${gCell} border-right: none; justify-content: flex-end;">रक्कम (Amount)</div>
        </div>
        ${milkSummaryRowsHtml}
      </div>
    </div>

    <!-- Other Products Table (if any) -->
    ${otherProductsSectionHtml}

    <!-- Payment Details & Grand Total (NO Paid Amount or Balance Due displayed) -->
    <div style="display: grid; grid-template-columns: 57% 41%; gap: 2%; margin-bottom: 12px; align-items: stretch;">
      <div style="border: 1px solid #000000; padding: 8px 10px; background-color: #ffffff; color: #000000; display: flex; gap: 10px; align-items: flex-start;">
        ${
          qrPngUrl
            ? `<div style="text-align: center; flex-shrink: 0;">
                <div id="invoice-qr-slot" style="width: 76px; height: 76px; border: 1px solid #000000; padding: 2px; background-color: #ffffff; box-sizing: border-box;"></div>
                <div style="font-size: 8px; font-weight: 700; color: #000000; margin-top: 3px;">SCAN &amp; PAY</div>
              </div>`
            : ''
        }
        <div style="flex: 1; min-width: 0; color: #000000; word-wrap: break-word; overflow-wrap: anywhere;">
          <div style="font-size: 10px; font-weight: 700; color: #000000; margin-bottom: 3px;">
            पेमेंट तपशील (Payment Details)
          </div>
          <div style="font-size: 9.5px; font-weight: 400; color: #000000; margin-bottom: 2px;">
            खाते नाव: ${escapeHtml(qrName)}
          </div>
          <div style="font-size: 10px; font-weight: 700; color: #000000; margin-bottom: 3px; word-break: break-all;">
            UPI ID: ${escapeHtml(upiId)}
          </div>
          <div style="font-size: 8.5px; font-weight: 400; color: #000000; line-height: 1.35;">
            Google Pay, PhonePe, Paytm अथवा इतर कोणत्याही UPI ॲपवरून स्कॅन करून बिल भरावे.
          </div>
        </div>
      </div>

      <div style="border: 1.5px solid #000000; padding: 8px 10px; background-color: #ffffff; color: #000000; display: flex; flex-direction: column; justify-content: space-between;">
        <div style="font-size: 9.5px; font-weight: 400; color: #000000;">
          <div style="display: flex; justify-content: space-between; padding: 2px 0;">
            <span>दूध खरेदी रक्कम:</span>
            <span>₹${milkAmount.toFixed(2)}</span>
          </div>
          ${
            productAmount > 0
              ? `<div style="display: flex; justify-content: space-between; padding: 2px 0;">
                  <span>इतर दुग्धजन्य पदार्थ:</span>
                  <span>₹${productAmount.toFixed(2)}</span>
                </div>`
              : ''
          }
          ${
            prevBalance > 0
              ? `<div style="display: flex; justify-content: space-between; padding: 2px 0;">
                  <span>मागील बाकी (Prev Balance):</span>
                  <span>₹${prevBalance.toFixed(2)}</span>
                </div>`
              : ''
          }
          ${
            otherCharges > 0
              ? `<div style="display: flex; justify-content: space-between; padding: 2px 0;">
                  <span>इतर आकार:</span>
                  <span>₹${otherCharges.toFixed(2)}</span>
                </div>`
              : ''
          }
          ${
            discount > 0
              ? `<div style="display: flex; justify-content: space-between; padding: 2px 0;">
                  <span>सूट (Discount):</span>
                  <span>-₹${discount.toFixed(2)}</span>
                </div>`
              : ''
          }
        </div>

        <div style="display: flex; justify-content: space-between; align-items: baseline; border-top: 1.5px solid #000000; padding-top: 6px; margin-top: 6px; color: #000000;">
          <span style="font-size: 10px; font-weight: 700;">एकूण देय रक्कम (Total):</span>
          <span style="font-size: 15px; font-weight: 700;">₹${finalAmount.toFixed(2)}</span>
        </div>
      </div>
    </div>

    <!-- Signatures & Footer -->
    <div style="border-top: 1px solid #000000; padding-top: 8px; color: #000000;">
      <div style="display: grid; grid-template-columns: 34% 32% 34%; align-items: end; margin-bottom: 8px;">
        <div style="text-align: center; padding: 0 12px;">
          <div style="border-bottom: 1px solid #000000; height: 28px; margin-bottom: 4px;"></div>
          <div style="font-size: 9px; font-weight: 400; color: #000000;">ग्राहकाची सही (Customer Signature)</div>
        </div>
        <div style="text-align: center; font-size: 9px; font-weight: 400; color: #000000; line-height: 1.35;">
          ${escapeHtml(dairyName)}<br/>${escapeHtml(marathiDairyName)}
        </div>
        <div style="text-align: center; padding: 0 12px;">
          <div style="border-bottom: 1px solid #000000; height: 28px; margin-bottom: 4px;"></div>
          <div style="font-size: 9px; font-weight: 400; color: #000000;">अधिकृत सही (Authorized Signature)</div>
        </div>
      </div>
      <div style="text-align: center; font-size: 9.5px; font-weight: 700; color: #000000; line-height: 1.35;">
        ${escapeHtml(marathiDairyName)}वर विश्वास ठेवल्याबद्दल मनापासून धन्यवाद! ताजे दूध, विश्वास आणि गुणवत्ता!
      </div>
      <div style="text-align: center; font-size: 8.5px; font-weight: 400; color: #000000; margin-top: 2px;">
        ही अधिकृत संगणकीय पावती आहे.
      </div>
    </div>
  `;

  mountContainer.appendChild(page);
  document.body.appendChild(mountContainer);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    // Measure exact coordinates of Logo and QR slots relative to the page before capture
    const pageRect = page.getBoundingClientRect();
    const logoSlotEl = page.querySelector('#invoice-logo-slot');
    const qrSlotEl = page.querySelector('#invoice-qr-slot');
    const getRelMmBox = (el, padPx = 2) => {
      if (!el || pageRect.width === 0) return null;
      const r = el.getBoundingClientRect();
      const pxToMm = 210 / pageRect.width;
      return {
        xMm: (r.left - pageRect.left + padPx) * pxToMm,
        yMm: (r.top - pageRect.top + padPx) * pxToMm,
        wMm: Math.max(1, (r.width - padPx * 2) * pxToMm),
        hMm: Math.max(1, (r.height - padPx * 2) * pxToMm),
      };
    };

    const logoBox = logoPngUrl ? getRelMmBox(logoSlotEl, 2) : null;
    const qrBox = qrPngUrl ? getRelMmBox(qrSlotEl, 2) : null;

    const canvas = await html2canvas(page, {
      scale: 2.5,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pdfWidthMm = 210;
    const pdfHeightMm = 297;
    const imgHeightMm = (canvas.height * pdfWidthMm) / canvas.width;

    if (imgHeightMm <= pdfHeightMm) {
      const imgData = canvas.toDataURL('image/png');
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidthMm, imgHeightMm);
      if (logoPngUrl && logoBox) {
        pdf.addImage(logoPngUrl, 'PNG', logoBox.xMm, logoBox.yMm, logoBox.wMm, logoBox.hMm);
      }
      if (qrPngUrl && qrBox) {
        pdf.addImage(qrPngUrl, 'PNG', qrBox.xMm, qrBox.yMm, qrBox.wMm, qrBox.hMm);
      }
    } else {
      const pageHeightPx = Math.floor((canvas.width * pdfHeightMm) / pdfWidthMm);
      let yOffsetPx = 0;
      let pageIndex = 0;

      while (yOffsetPx < canvas.height) {
        const sliceHeightPx = Math.min(pageHeightPx, canvas.height - yOffsetPx);
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sliceHeightPx;
        const ctx = sliceCanvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          yOffsetPx,
          canvas.width,
          sliceHeightPx,
          0,
          0,
          canvas.width,
          sliceHeightPx
        );

        const sliceImg = sliceCanvas.toDataURL('image/png');
        const sliceHeightMm = (sliceHeightPx * pdfWidthMm) / canvas.width;
        const pageTopMm = pageIndex * pdfHeightMm;
        const pageBottomMm = pageTopMm + sliceHeightMm;
        if (pageIndex > 0) pdf.addPage();
        pdf.addImage(sliceImg, 'PNG', 0, 0, pdfWidthMm, sliceHeightMm);

        if (logoPngUrl && logoBox && logoBox.yMm >= pageTopMm && logoBox.yMm < pageBottomMm) {
          pdf.addImage(logoPngUrl, 'PNG', logoBox.xMm, logoBox.yMm - pageTopMm, logoBox.wMm, logoBox.hMm);
        }
        if (qrPngUrl && qrBox && qrBox.yMm >= pageTopMm && qrBox.yMm < pageBottomMm) {
          pdf.addImage(qrPngUrl, 'PNG', qrBox.xMm, qrBox.yMm - pageTopMm, qrBox.wMm, qrBox.hMm);
        }

        yOffsetPx += sliceHeightPx;
        pageIndex++;
      }
    }

    return pdf;
  } finally {
    if (mountContainer.parentNode) {
      mountContainer.parentNode.removeChild(mountContainer);
    }
  }
};
