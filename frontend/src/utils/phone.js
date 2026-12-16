/**
 * Chuẩn hóa các kiểu nhập số điện thoại Việt Nam về dạng 0xxxxxxxxx:
 * - "0901 234 567", "0901.234.567", "0901-234-567", "(090) 123-4567"
 * - "+84901234567", "+84 901 234 567", "+840901234567", "0084901234567"
 * - "84901234567" (11 số bắt đầu 84)
 * - "843511797" (9 số thiếu số 0 đầu) -> "0843511797"
 * - Số máy bàn "02838123456" (11 số bắt đầu 02)
 */
export const normalizeVNPhone = (raw) => {
  let cleaned = String(raw || '').trim().replace(/[\s().-]+/g, '');
  if (!cleaned) return '';

  if (cleaned.startsWith('+84')) {
    cleaned = cleaned.slice(3);
    cleaned = cleaned.startsWith('0') ? cleaned : `0${cleaned}`;
  } else if (cleaned.startsWith('0084')) {
    cleaned = cleaned.slice(4);
    cleaned = cleaned.startsWith('0') ? cleaned : `0${cleaned}`;
  } else if (/^84(0)?(3|5|7|8|9)\d{8}$/.test(cleaned) || /^84(0)?2\d{9}$/.test(cleaned)) {
    cleaned = cleaned.replace(/^840?/, '0');
  } else if (/^(3|5|7|8|9)\d{8}$/.test(cleaned)) {
    cleaned = `0${cleaned}`;
  }

  return cleaned;
};

export const isValidVNPhone = (raw) => {
  const normalized = normalizeVNPhone(raw);
  return /^0(3|5|7|8|9)\d{8}$/.test(normalized) || /^02\d{9}$/.test(normalized);
};
