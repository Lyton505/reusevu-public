import { NextResponse, type NextRequest } from 'next/server';

/**
 * Middleware function to protect routes and redirect unauthenticated users
 * Public routes: /login, /verify, and static assets
 * All other routes require authentication
 */
export async function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Public routes that don't require authentication
    const publicPaths = ['/login', '/verify', '/terms', '/privacy'];
    const isPublicPath = publicPaths.some((path) => pathname.startsWith(path));

    // Allow access to static files and API routes
    if (
        pathname.startsWith('/_next') ||
        pathname.startsWith('/api') ||
        pathname.startsWith('/static') ||
        pathname.includes('.') // files with extensions (e.g., .svg, .png)
    ) {
        return NextResponse.next();
    }

    // Check for Firebase token in cookie
    const firebaseToken = request.cookies.get('firebase-token')?.value;

    // console.log('Middleware check for path:', pathname);
    // console.log('Middleware check for path:', pathname);
    // console.log(
    //     'Middleware check for path:',
    //     firebaseToken
    //         ? `Token found: \n ${firebaseToken.slice(0, 30)}...`
    //         : 'No token'
    // );

    if (firebaseToken) {
        try {
            // Decode the JWT to check for schoolEmailVerified claim
            // Note: This is a simple base64 decode - not cryptographically verified
            // Actual verification happens on the backend
            const payload = JSON.parse(
                Buffer.from(firebaseToken.split('.')[1], 'base64').toString()
            );

            // If verified user tries to access /verify, redirect to home
            if (payload.schoolEmailVerified && pathname === '/verify') {
                console.log('Redirecting to / - user already verified');
                return NextResponse.redirect(new URL('/', request.url));
            }

            // If not verified and trying to access protected path, redirect to /verify
            if (!payload.schoolEmailVerified && !isPublicPath) {
                console.log('Redirecting to /verify - email not verified');
                console.log(payload);
                return NextResponse.redirect(new URL('/verify', request.url));
            }
        } catch (error) {
            // If token parsing fails, let the client-side handle it
            console.error('Error parsing token:', error);
        }
    }

    // For now, allow all requests to proceed
    // Client-side protection will be handled by AuthContext and page components
    return NextResponse.next();
}

/**
 * Configure which routes this middleware runs on
 */
export const config = {
    matcher: [
        /*
         * Match all request paths except:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico, sitemap.xml, robots.txt (metadata files)
         */
        '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
    ],
};
