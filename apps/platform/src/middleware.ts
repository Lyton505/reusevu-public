import { NextResponse, type NextRequest } from 'next/server';

/**
 * Middleware function to handle incoming requests.
 * Currently empty - add your middleware logic here.
 */
export async function middleware(request: NextRequest) {
    return NextResponse.next();
}
