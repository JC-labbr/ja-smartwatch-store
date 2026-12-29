import { NextResponse } from 'next/server';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET || 'ja_smartwatch_chave_secreta_2026'
);

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('ja_admin_token')?.value;
    if (!token) return NextResponse.json({ authenticated: false }, { status: 401 });

    await jwtVerify(token, secret);
    return NextResponse.json({ authenticated: true });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json();
    const validUser = process.env.ADMIN_USER || 'admin';
    const validPass = process.env.ADMIN_PASSWORD_HASH || '123456';

    if (username !== validUser || password !== validPass) {
      return NextResponse.json({ error: 'Usuário ou senha inválidos.' }, { status: 401 });
    }

    const token = await new SignJWT({ role: 'admin', user: username })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('7d')
      .sign(secret);

    const response = NextResponse.json({ authenticated: true });
    response.cookies.set('ja_admin_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch {
    return NextResponse.json({ error: 'Erro ao realizar login.' }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.delete('ja_admin_token');
  return response;
}