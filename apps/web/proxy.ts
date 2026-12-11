import { NextResponse, type NextRequest } from 'next/server';

// Esqueleto do RED (03-12): ainda não renova a sessão.
export async function proxy(_request: NextRequest) {
  return NextResponse.next();
}

export const config = { matcher: [] as string[] };
