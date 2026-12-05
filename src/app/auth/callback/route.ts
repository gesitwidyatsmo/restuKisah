import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { ensureUserProfile, getUserWeddingsWithRole } from '@/lib/auth/dal';
import { mapAuthErrorToIndonesian, sanitizeNextPath } from '@/lib/auth/validation';

function redirectWithAuthError(origin: string, message: string) {
  return NextResponse.redirect(
    `${origin}/login?error=${encodeURIComponent(message)}`
  );
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const errorParam = searchParams.get('error');
  const errorCode = searchParams.get('error_code');
  const errorDescription = searchParams.get('error_description');
  const next = sanitizeNextPath(searchParams.get('next'), '/dashboard');

  if (errorParam || errorCode || errorDescription) {
    const mapped = mapAuthErrorToIndonesian(
      errorDescription || errorParam || '',
      errorCode || undefined
    );
    return redirectWithAuthError(origin, mapped);
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error('[auth/callback] exchangeCodeForSession failed:', error.code, error.message);
      const mapped = mapAuthErrorToIndonesian(error.message, error.code);
      return redirectWithAuthError(
        origin,
        mapped === error.message
          ? 'Tautan autentikasi gagal atau sudah kedaluwarsa.'
          : mapped
      );
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error) {
      console.error('[auth/callback] verifyOtp failed:', error.code, error.message);
      const mapped = mapAuthErrorToIndonesian(error.message, error.code);
      return redirectWithAuthError(
        origin,
        mapped === error.message
          ? 'Verifikasi email gagal atau tautan sudah kedaluwarsa.'
          : mapped
      );
    }
  } else {
    return redirectWithAuthError(
      origin,
      'Tautan autentikasi tidak valid atau sudah kedaluwarsa. Silakan ajukan ulang tautan baru.'
    );
  }

  if (next === '/reset-password') {
    return NextResponse.redirect(`${origin}/reset-password`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirectWithAuthError(
      origin,
      'Sesi pengguna tidak ditemukan setelah verifikasi. Silakan masuk kembali.'
    );
  }

  const cookieStore = await cookies();
  cookieStore.delete('restukisah_active_wedding');

  await ensureUserProfile(user);
  const memberships = await getUserWeddingsWithRole(user.id);

  if (memberships.length === 0) {
    return NextResponse.redirect(`${origin}/onboarding`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
