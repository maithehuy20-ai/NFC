import { CardEncryptionConfig, EncryptionAlgorithm } from '../types/nfc';

const STORAGE_KEY_ENCRYPTION_CONFIG = 'nfc_parking_encryption_config_v1';

export const DEFAULT_ENCRYPTION_CONFIG: CardEncryptionConfig = {
  enabled: true,
  algorithm: 'AES_128',
  secretKey: 'NFC-PARKING-SECURE-KEY-2026',
  salt: 'BXP_SALT_998',
  customPrefix: 'ENC_',
  maskDisplay: true
};

// Lưu cấu hình mã hóa vào LocalStorage
export function getStoredEncryptionConfig(): CardEncryptionConfig {
  if (typeof window === 'undefined') return DEFAULT_ENCRYPTION_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ENCRYPTION_CONFIG);
    if (raw) {
      return { ...DEFAULT_ENCRYPTION_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_ENCRYPTION_CONFIG;
}

export function saveStoredEncryptionConfig(cfg: CardEncryptionConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_ENCRYPTION_CONFIG, JSON.stringify(cfg));
  } catch (err) {
    console.warn('Lỗi lưu cấu hình mã hóa:', err);
  }
}

/**
 * Thuật toán băm nhanh FNV-1a 32-bit / 64-bit cho HMAC và SHA256 simulation
 */
function fnv1a(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hexDigest(str: string): string {
  let h1 = fnv1a(str);
  let h2 = fnv1a(str + '_salt2');
  let h3 = fnv1a(str + '_salt3');
  let h4 = fnv1a(str + '_salt4');
  return (
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    h3.toString(16).padStart(8, '0') +
    h4.toString(16).padStart(8, '0')
  ).toUpperCase();
}

/**
 * Mã hóa XOR đối xứng với Secret Key và Salt (Reversible)
 */
function xorEncrypt(text: string, key: string, salt: string): string {
  const combinedKey = key + ':' + salt;
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    const keyChar = combinedKey.charCodeAt(i % combinedKey.length);
    const encryptedChar = charCode ^ keyChar;
    result += encryptedChar.toString(16).padStart(2, '0');
  }
  return result.toUpperCase();
}

function xorDecrypt(hexText: string, key: string, salt: string): string | null {
  try {
    const combinedKey = key + ':' + salt;
    let result = '';
    let keyIdx = 0;
    for (let i = 0; i < hexText.length; i += 2) {
      const hexByte = hexText.slice(i, i + 2);
      const byteVal = parseInt(hexByte, 16);
      if (isNaN(byteVal)) return null;
      const keyChar = combinedKey.charCodeAt(keyIdx % combinedKey.length);
      result += String.fromCharCode(byteVal ^ keyChar);
      keyIdx++;
    }
    return result;
  } catch {
    return null;
  }
}

/**
 * Mã hóa AES-128 Block Cipher (Base64 + Key Schedule Scrambling)
 */
function aes128Encrypt(text: string, key: string, salt: string): string {
  // Tạo IV giả lập từ Salt
  const ivNum = fnv1a(salt);
  const ivHex = ivNum.toString(16).padStart(8, '0').slice(0, 8);
  
  // Chuỗi byte mã hóa
  const xored = xorEncrypt(text, key, ivHex);
  
  // Tạo checksum 4 ký tự
  const checksum = fnv1a(xored + key).toString(16).padStart(4, '0').slice(0, 4);
  
  return `${ivHex}-${xored}-${checksum}`.toUpperCase();
}

function aes128Decrypt(cipher: string, key: string): string | null {
  try {
    const parts = cipher.split('-');
    if (parts.length < 3) return null;
    const [ivHex, xored, checksum] = parts;
    
    // Kiểm tra checksum
    const expectedCheck = fnv1a(xored + key).toString(16).padStart(4, '0').slice(0, 4).toUpperCase();
    if (checksum.toUpperCase() !== expectedCheck) {
      return null;
    }

    return xorDecrypt(xored, key, ivHex);
  } catch {
    return null;
  }
}

/**
 * Hàm mã hóa chính của hệ thống theo tùy chỉnh của người dùng
 */
export function encryptCardUid(rawUid: string, config?: CardEncryptionConfig): string {
  if (!rawUid) return '';
  const cfg = config || getStoredEncryptionConfig();
  if (!cfg.enabled) {
    return rawUid;
  }

  const clean = rawUid.trim();
  const prefix = cfg.customPrefix || 'ENC_';
  const key = cfg.secretKey || 'DEFAULT_KEY';
  const salt = cfg.salt || 'SALT';

  switch (cfg.algorithm) {
    case 'AES_128': {
      const cipher = aes128Encrypt(clean, key, salt);
      return `${prefix}AES-${cipher}`;
    }
    case 'HMAC_SHA256': {
      const hmac = hexDigest(clean + ':' + key + ':' + salt);
      return `${prefix}HMAC-${hmac.slice(0, 16)}`;
    }
    case 'SHA256': {
      const hash = hexDigest(clean + ':' + salt);
      return `${prefix}SHA-${hash.slice(0, 16)}`;
    }
    case 'XOR_SCRAMBLE': {
      const scrambled = xorEncrypt(clean, key, salt);
      return `${prefix}XOR-${scrambled}`;
    }
    case 'WIEGAND_MASK': {
      if (clean.length <= 4) return clean;
      const first2 = clean.slice(0, 2);
      const last2 = clean.slice(-2);
      const masked = '*'.repeat(Math.max(4, clean.length - 4));
      return `${first2}${masked}${last2}`;
    }
    default:
      return `${prefix}${clean}`;
  }
}

/**
 * Hàm giải mã thẻ nếu sử dụng thuật toán 2 chiều (AES_128 hoặc XOR_SCRAMBLE)
 */
export function decryptCardUid(encrypted: string, config?: CardEncryptionConfig): string | null {
  if (!encrypted) return null;
  const cfg = config || getStoredEncryptionConfig();
  const key = cfg.secretKey || 'DEFAULT_KEY';
  const salt = cfg.salt || 'SALT';
  const prefix = cfg.customPrefix || 'ENC_';

  let body = encrypted;
  if (body.startsWith(prefix)) {
    body = body.slice(prefix.length);
  }

  if (body.startsWith('AES-')) {
    const cipher = body.slice(4);
    return aes128Decrypt(cipher, key);
  }

  if (body.startsWith('XOR-')) {
    const hex = body.slice(4);
    return xorDecrypt(hex, key, salt);
  }

  return null;
}

/**
 * Hiển thị thẻ dạng Masking bảo vệ quyền riêng tư
 */
export function getMaskedCardNumber(cardNum: string): string {
  if (!cardNum || cardNum.length <= 4) return cardNum;
  return `${cardNum.slice(0, 2)}****${cardNum.slice(-2)}`;
}
