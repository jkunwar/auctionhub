import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PROTECTED = ['/dashboard', '/profile', '/bids', '/my-auctions']
const AUTH_ONLY = ['/login', '/register', '/forgot-password', '/reset-password']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const hasSession = request.cookies.has('has_session')

  // Already logged in — redirect away from auth pages
  if (AUTH_ONLY.some((p) => pathname.startsWith(p)) && hasSession) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Not logged in — redirect to login with return path
  if (PROTECTED.some((p) => pathname.startsWith(p)) && !hasSession) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
