// CRC16-CCITT calculation for QRIS (Polynomial 0x1021)
function crc16ccitt(text: string): string {
  let crc = 0xFFFF;
  for (let c = 0; c < text.length; c++) {
    crc ^= text.charCodeAt(c) << 8;
    for (let i = 0; i < 8; i++) {
      if (crc & 0x8000) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc = crc << 1;
      }
    }
  }
  // Hex string, uppercase, padded to 4 chars
  return (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
}

export interface QrisData {
  merchantName: string;
  merchantCity: string;
  originalString: string;
}

// Simple parser to extract basic info (Merchant Name tag 59)
export const parseQris = (qris: string): QrisData => {
  let merchantName = "UNKNOWN MERCHANT";
  let merchantCity = "UNKNOWN CITY";

  // Simple loop to find tags (Tag - Length - Value)
  let i = 0;
  while (i < qris.length) {
    const id = qris.substring(i, i + 2);
    const lenStr = qris.substring(i + 2, i + 4);
    const len = parseInt(lenStr, 10);
    
    if (isNaN(len)) break;

    const value = qris.substring(i + 4, i + 4 + len);

    if (id === '59') merchantName = value;
    if (id === '60') merchantCity = value;
    // CRC is usually 63, stops parsing if we hit end or just need name
    
    i += 4 + len;
  }

  return { merchantName, merchantCity, originalString: qris };
};

export const updateQrisMerchantData = (qris: string, name: string, city: string): string => {
  let newQris = "";
  let i = 0;
  
  while (i < qris.length) {
    const id = qris.substring(i, i + 2);
    const lenStr = qris.substring(i + 2, i + 4);
    const len = parseInt(lenStr, 10);
    
    if (isNaN(len)) break;
    
    // Stop before CRC (Tag 63)
    if (id === '63') {
        break;
    }

    if (id === '59') {
        // Merchant Name
        const val = name.trim();
        const valLen = val.length.toString().padStart(2, '0');
        newQris += `59${valLen}${val}`;
    } else if (id === '60') {
        // Merchant City
        const val = city.trim();
        const valLen = val.length.toString().padStart(2, '0');
        newQris += `60${valLen}${val}`;
    } else {
        newQris += qris.substring(i, i + 4 + len);
    }
    
    i += 4 + len;
  }
  
  newQris += "6304";
  const crc = crc16ccitt(newQris);
  return newQris + crc;
};

export const generateDynamicQris = (staticQris: string, amount: number): string => {
  if (!staticQris) return "";

  // 1. Remove CRC (Tag 63) from the end if present
  // Usually the last 4 chars are the CRC value, and preceding 4 are "6304"
  // But safer to strip everything after the last occurrence of "6304" if it exists, or just rebuild.
  
  // Strategy: Rebuild the string excluding Tag 54 (Amount) and Tag 63 (CRC), then append new Amount and new CRC.
  
  let newQris = "";
  let i = 0;
  
  // Static QR typically shouldn't have amount, but if we are converting, we strip existing 54
  while (i < staticQris.length) {
    const id = staticQris.substring(i, i + 2);
    const lenStr = staticQris.substring(i + 2, i + 4);
    const len = parseInt(lenStr, 10);
    if (isNaN(len)) break;

    if (id === '63') {
       // Stop before CRC
       break;
    }
    
    // Skip existing amount (54) or Point of Initiation Method (01) if we want to force dynamic
    // Tag 01: 11 = Static, 12 = Dynamic. We should switch 01 to 12.
    if (id === '01') {
        newQris += "010212"; // Force Dynamic
    } else if (id !== '54') {
        newQris += staticQris.substring(i, i + 4 + len);
    }

    i += 4 + len;
  }

  // 2. Add Amount Tag (54)
  if (amount > 0) {
      const amountStr = amount.toString();
      const amountLen = amountStr.length.toString().padStart(2, '0');
      newQris += `54${amountLen}${amountStr}`;
  }

  // 3. Prepare for CRC calculation
  newQris += "6304";
  
  // 4. Calculate CRC
  const crc = crc16ccitt(newQris);
  
  return newQris + crc;
};

export const formatRupiah = (num: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num).replace('Rp', 'Rp'); // Remove space if desired, standard has space usually
};