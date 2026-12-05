export const RESERVED_SLUGS = new Set([
  'login',
  'register',
  'signup',
  'signin',
  'logout',
  'forgot-password',
  'reset-password',
  'onboarding',
  'dashboard',
  'auth',
  'api',
  'demo',
  'admin',
  'settings',
  'check-in',
  'privacy',
  'terms',
  'legal',
  'kebijakan-privasi',
  'syarat-ketentuan',
  'favicon.ico',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return 'Email wajib diisi.';
  if (!EMAIL_REGEX.test(normalized)) return 'Format email tidak valid.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Kata sandi wajib diisi.';
  if (password.length < 8) return 'Kata sandi minimal 8 karakter.';
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Kata sandi harus mengandung minimal huruf dan angka.';
  }
  return null;
}

export function normalizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function validateSlug(slug: string): string | null {
  const clean = normalizeSlug(slug);
  if (!clean) return 'Slug URL undangan wajib diisi.';
  if (clean.length < 3) return 'Slug URL minimal 3 karakter.';
  if (clean.length > 60) return 'Slug URL maksimal 60 karakter.';
  if (!SLUG_REGEX.test(clean)) {
    return 'Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (-).';
  }
  if (RESERVED_SLUGS.has(clean)) {
    return `Slug "${clean}" dicadangkan oleh sistem. Silakan pilih slug lain.`;
  }
  return null;
}

export function sanitizeNextPath(
  rawNext: string | null | undefined,
  fallback = '/dashboard'
): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  if (trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}

export function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function getSiteOrigin(requestOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  if (requestOrigin) {
    return requestOrigin.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

export function getSiteDisplayHost(runtimeOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const candidate =
    configured && /^https?:\/\//i.test(configured)
      ? configured
      : runtimeOrigin?.trim() || 'http://localhost:3000';

  try {
    return new URL(candidate).host;
  } catch {
    return candidate.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }
}

export function getClientActionOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return getSiteOrigin();
}

const AUTH_ERROR_RULES: Array<{
  codes?: string[];
  patterns?: RegExp[];
  text: string;
}> = [
  {
    codes: ['invalid_credentials'],
    patterns: [/invalid login credentials/],
    text: 'Email atau kata sandi salah. Silakan periksa kembali.',
  },
  {
    codes: ['email_not_confirmed'],
    patterns: [/email not confirmed/],
    text: 'Email Anda belum diverifikasi. Silakan cek kotak masuk atau folder spam email Anda.',
  },
  {
    codes: ['user_already_exists', 'email_exists'],
    patterns: [/user already registered/, /already been registered/],
    text: 'Email ini sudah terdaftar. Silakan masuk ke akun Anda.',
  },
  {
    codes: ['email_address_invalid'],
    patterns: [/email address .* is invalid/, /unable to validate email address/],
    text: 'Alamat email ditolak server autentikasi (tidak valid atau tidak mendukung email uji/bounce). Gunakan alamat email aktif yang valid atau masuk dengan Google.',
  },
  {
    codes: ['email_address_not_authorized'],
    patterns: [/not authorized/],
    text: 'Alamat email belum diizinkan oleh konfigurasi pengirim email (SMTP) server. Aktifkan Custom SMTP di Supabase atau gunakan Daftar dengan Google.',
  },
  {
    codes: ['over_email_send_rate_limit', 'over_request_rate_limit'],
    patterns: [/rate limit/, /too many requests/],
    text: 'Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu beberapa saat lalu coba lagi.',
  },
  {
    codes: ['weak_password'],
    patterns: [/password should be at least/],
    text: 'Kata sandi terlalu lemah atau terlalu pendek. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.',
  },
  {
    codes: ['same_password'],
    patterns: [/same password/, /new password should be different/],
    text: 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.',
  },
  {
    codes: ['signup_disabled', 'email_provider_disabled'],
    text: 'Pendaftaran melalui email saat ini sedang dinonaktifkan.',
  },
  {
    codes: ['pkce_code_verifier_not_found', 'bad_code_verifier'],
    patterns: [/code verifier/, /both auth code and code verifier/],
    text: 'Tautan verifikasi tidak cocok dengan sesi browser ini (dibuka di browser/perangkat berbeda atau cookie berubah). Silakan minta kirim ulang email verifikasi di browser yang sama, atau masuk jika akun sudah aktif.',
  },
  {
    codes: ['otp_expired', 'session_expired'],
    patterns: [/auth session missing/, /email link is invalid/, /expired/],
    text: 'Tautan atau sesi verifikasi sudah kedaluwarsa atau pernah dipakai. Silakan ajukan tautan baru.',
  },
  {
    patterns: [/network/, /fetch/],
    text: 'Koneksi ke server autentikasi gagal. Periksa jaringan internet Anda.',
  },
];

export function mapAuthErrorToIndonesian(message: string, code?: string): string {
  const lower = message.toLowerCase();
  const normalizedCode = code?.toLowerCase();

  const matched = AUTH_ERROR_RULES.find(
    (rule) =>
      (normalizedCode && rule.codes?.includes(normalizedCode)) ||
      rule.patterns?.some((pattern) => pattern.test(lower))
  );

  return matched?.text ?? (message || 'Terjadi kesalahan pada proses autentikasi.');
}
