const xlsx = require('xlsx');

/**
 * Parse milk register Excel file matching EVENING MILK.xlsx structure
 * Headers in row 1:
 * Col 0: अ. क्र (Sr No)
 * Col 1: नाव (Name)
 * Col 2: (Empty)
 * Col 3: दूध प्रकार (Milk Type: G or M)
 * Col 4: भाव (Rate)
 * Col 5: एकूण दूध (Total Milk)
 * Col 6: रुपये (Milk Amount)
 * Col 7: मागील बाकी (Prev Balance)
 * Col 8: इतर (Other)
 * Col 9: एकूण रुपये (Total Amount)
 * Col 10: (Empty)
 * Col 11-41: Days 1 to 31
 */
const parseMilkRegisterExcel = (filePath) => {
  const workbook = xlsx.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];

  // Convert to array of arrays
  const rows = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

  if (!rows || rows.length < 2) {
    throw new Error('Excel file is empty or does not have enough rows');
  }

  // Look for header row (contains 'नाव' or 'Name' or 'अ. क्र' or row 0)
  let headerRowIndex = 0;
  for (let r = 0; r < Math.min(10, rows.length); r++) {
    const rowStr = rows[r].map(c => String(c).trim()).join(' ');
    if (rowStr.includes('नाव') || rowStr.includes('दूध') || rowStr.includes('अ. क्र') || rowStr.includes('Name')) {
      headerRowIndex = r;
      break;
    }
  }

  const headerRow = rows[headerRowIndex] || [];
  
  // Find column indexes
  let colSr = 0;
  let colName = 1;
  let colType = 3;
  let colRate = 4;
  let colTotalMilk = 5;
  let colMilkAmount = 6;
  let colPrevBalance = 7;
  let colOther = 8;
  let colTotalAmount = 9;
  let dayColStart = 11; // Col L (index 11) is day 1

  // Dynamic header matching
  headerRow.forEach((h, idx) => {
    const headerText = String(h).trim();
    if (headerText.includes('अ. क्र') || headerText.toLowerCase().includes('sr')) colSr = idx;
    else if (headerText.includes('नाव') || headerText.toLowerCase().includes('name')) colName = idx;
    else if (headerText.includes('प्रकार') || headerText.toLowerCase().includes('type')) colType = idx;
    else if (headerText.includes('भाव') || headerText.toLowerCase().includes('rate')) colRate = idx;
    else if (headerText.includes('एकूण दूध') || headerText.toLowerCase().includes('total milk')) colTotalMilk = idx;
    else if (headerText.includes('रुपये') && !headerText.includes('एकूण')) colMilkAmount = idx;
    else if (headerText.includes('मागील बाकी') || headerText.toLowerCase().includes('previous') || headerText.toLowerCase().includes('balance')) colPrevBalance = idx;
    else if (headerText.includes('इतर') || headerText.toLowerCase().includes('other')) colOther = idx;
    else if (headerText.includes('एकूण रुपये') || headerText.toLowerCase().includes('grand total')) colTotalAmount = idx;
    else if (headerText === '1' && dayColStart === 11) dayColStart = idx;
  });

  const parsedCustomers = [];
  const parsedMilkRecords = [];
  const errors = [];

  for (let r = headerRowIndex + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    const srVal = row[colSr];
    const nameVal = row[colName];

    // If both sr and name are empty, skip
    if ((srVal === '' || srVal === undefined) && (nameVal === '' || nameVal === undefined)) {
      continue;
    }

    const customerId = parseInt(srVal, 10) || parsedCustomers.length + 1;
    const name = String(nameVal || '').trim();
    if (!name) continue;

    const rawType = String(row[colType] || 'G').trim().toUpperCase();
    const milkType = rawType.startsWith('M') ? 'M' : 'G';
    const rate = parseFloat(row[colRate]) || (milkType === 'M' ? 75 : 60);
    const prevBalance = parseFloat(row[colPrevBalance]) || 0;
    const otherCharges = parseFloat(row[colOther]) || 0;

    // Daily entries from day 1 to 31
    const dailyQuantities = {};
    let totalLitreSum = 0;

    for (let day = 1; day <= 31; day++) {
      const colIdx = dayColStart + (day - 1);
      const val = row[colIdx];
      if (val !== undefined && val !== '' && !isNaN(parseFloat(val))) {
        const qty = parseFloat(val);
        dailyQuantities[day] = qty;
        totalLitreSum += qty;
      }
    }

    parsedCustomers.push({
      customerId,
      name,
      marathiName: name,
      milkType,
      milkRate: rate,
      previousBalance: prevBalance,
      otherCharges: otherCharges,
      totalLitres: totalLitreSum,
      dailyQuantities,
    });
  }

  return {
    sheetName,
    totalRowsFound: parsedCustomers.length,
    customers: parsedCustomers,
    errors,
  };
};

module.exports = { parseMilkRegisterExcel };
