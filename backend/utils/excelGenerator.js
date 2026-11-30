const xlsx = require('xlsx');

/**
 * Generate Excel register matching EVENING MILK.xlsx layout
 * @param {Array} records - array of customer register rows
 * @param {String} monthName - e.g. "OCTOBER 2026"
 * @returns {Buffer} Excel workbook buffer
 */
const generateMilkRegisterExcel = (records, monthTitle = 'OCTOBER 2026') => {
  const wb = xlsx.utils.book_new();

  // Header row matching EVENING MILK.xlsx exactly
  const headers = [
    'अ. क्र ',
    'नाव ',
    '',
    'दूध प्रकार ',
    'भाव ',
    'एकूण दूध ',
    'रुपये ',
    'मागील बाकी ',
    'इतर',
    'एकूण रुपये ',
    '',
    '1', '2', '3', '4', '5', '6', '7', '8', '9', '10',
    '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
    '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31'
  ];

  const dataRows = [headers];

  // Optional blank separator row as in original file
  dataRows.push(new Array(42).fill(''));

  let currentRowNum = 3;

  records.forEach((rec, idx) => {
    const isBoth = rec.milkType === 'B';

    if (isBoth) {
      // Line 1: Cow Milk Line
      const cowRow = new Array(42).fill('');
      cowRow[0] = rec.customerId || idx + 1;
      cowRow[1] = `${rec.name || ''} (गाय)`;
      cowRow[2] = '';
      cowRow[3] = 'गाय (Cow)';
      cowRow[4] = Number(rec.milkRate || rec.rate) || 60;
      cowRow[5] = { f: `SUM(L${currentRowNum}:AP${currentRowNum})` };
      cowRow[6] = { f: `F${currentRowNum}*E${currentRowNum}` };
      cowRow[7] = 0;
      cowRow[8] = 0;
      cowRow[9] = { f: `G${currentRowNum}+H${currentRowNum}+I${currentRowNum}` };
      cowRow[10] = '';

      for (let day = 1; day <= 31; day++) {
        const dayQty = (rec.dailyQuantities && rec.dailyQuantities[day] !== undefined)
          ? Number(rec.dailyQuantities[day])
          : (rec.days && rec.days[`d${day}`] !== undefined)
          ? Number(rec.days[`d${day}`])
          : '';
        cowRow[10 + day] = dayQty !== 0 ? dayQty : '';
      }
      dataRows.push(cowRow);
      currentRowNum++;

      // Line 2: Buffalo Milk Line
      const buffRow = new Array(42).fill('');
      buffRow[0] = rec.customerId || idx + 1;
      buffRow[1] = `${rec.name || ''} (म्हैस)`;
      buffRow[2] = '';
      buffRow[3] = 'म्हैस (Buff)';
      buffRow[4] = Number(rec.buffaloRate || rec.buffRate) || 75;
      buffRow[5] = { f: `SUM(L${currentRowNum}:AP${currentRowNum})` };
      buffRow[6] = { f: `F${currentRowNum}*E${currentRowNum}` };
      buffRow[7] = Number(rec.previousBalance || rec.prevBalance) || 0;
      buffRow[8] = Number(rec.otherCharges) || 0;
      buffRow[9] = { f: `G${currentRowNum}+H${currentRowNum}+I${currentRowNum}` };
      buffRow[10] = '';

      for (let day = 1; day <= 31; day++) {
        const dayQty = (rec.buffDailyQuantities && rec.buffDailyQuantities[day] !== undefined)
          ? Number(rec.buffDailyQuantities[day])
          : (rec.buffDays && rec.buffDays[`d${day}`] !== undefined)
          ? Number(rec.buffDays[`d${day}`])
          : '';
        buffRow[10 + day] = dayQty !== 0 ? dayQty : '';
      }
      dataRows.push(buffRow);
      currentRowNum++;
    } else {
      // Single Milk Line (Cow Only or Buffalo Only)
      const isBuff = rec.milkType === 'M';
      const row = new Array(42).fill('');
      row[0] = rec.customerId || idx + 1;
      row[1] = rec.name || '';
      row[2] = '';
      row[3] = isBuff ? 'म्हैस (Buff)' : 'गाय (Cow)';
      row[4] = isBuff ? (Number(rec.buffaloRate || rec.buffRate || rec.milkRate) || 75) : (Number(rec.milkRate || rec.rate) || 60);
      row[5] = { f: `SUM(L${currentRowNum}:AP${currentRowNum})` };
      row[6] = { f: `F${currentRowNum}*E${currentRowNum}` };
      row[7] = Number(rec.previousBalance || rec.prevBalance) || 0;
      row[8] = Number(rec.otherCharges) || 0;
      row[9] = { f: `G${currentRowNum}+H${currentRowNum}+I${currentRowNum}` };
      row[10] = '';

      for (let day = 1; day <= 31; day++) {
        const dayQty = isBuff
          ? (rec.buffDailyQuantities && rec.buffDailyQuantities[day] !== undefined)
            ? Number(rec.buffDailyQuantities[day])
            : (rec.buffDays && rec.buffDays[`d${day}`] !== undefined)
            ? Number(rec.buffDays[`d${day}`])
            : (rec.dailyQuantities && rec.dailyQuantities[day] !== undefined)
            ? Number(rec.dailyQuantities[day])
            : ''
          : (rec.dailyQuantities && rec.dailyQuantities[day] !== undefined)
            ? Number(rec.dailyQuantities[day])
            : (rec.days && rec.days[`d${day}`] !== undefined)
            ? Number(rec.days[`d${day}`])
            : '';
        row[10 + day] = dayQty !== 0 ? dayQty : '';
      }

      dataRows.push(row);
      currentRowNum++;
    }
  });

  const ws = xlsx.utils.aoa_to_sheet(dataRows);

  // Set column widths
  const colWidths = [
    { wch: 8 },  // अ. क्र
    { wch: 18 }, // नाव
    { wch: 3 },  // spacer
    { wch: 12 }, // दूध प्रकार
    { wch: 8 },  // भाव
    { wch: 11 }, // एकूण दूध
    { wch: 10 }, // रुपये
    { wch: 12 }, // मागील बाकी
    { wch: 8 },  // इतर
    { wch: 12 }, // एकूण रुपये
    { wch: 3 },  // spacer
  ];
  // 31 day columns
  for (let i = 1; i <= 31; i++) {
    colWidths.push({ wch: 5 });
  }
  ws['!cols'] = colWidths;

  xlsx.utils.book_append_sheet(wb, ws, monthTitle.substring(0, 31));

  return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

module.exports = { generateMilkRegisterExcel };
