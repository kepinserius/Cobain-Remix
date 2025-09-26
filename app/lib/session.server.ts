import { createCookieSessionStorage, redirect } from "@remix-run/node";
import { prisma } from "./db.server";

// Create session storage with secure cookie
export const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "__session",
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secrets: [process.env.SESSION_SECRET || "default-secret"],
    secure: process.env.NODE_ENV === "production",
  },
});

// Session keys
const USER_SESSION_KEY = "userId";
const USER_ROLE_KEY = "userRole";

// Get current user from session
export async function getUser(request: Request) {
  const session = await getSession(request);
  const userId = session.get(USER_SESSION_KEY);
  
  if (!userId) return null;
  
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true
      }
    });
    
    return user;
  } catch (error) {
    return null;
  }
}

// Get user session
export async function getSession(request: Request) {
  const cookie = request.headers.get("Cookie");
  return sessionStorage.getSession(cookie);
}

// Create session for user
export async function createUserSession(userId: string, userRole: string, redirectTo: string = "/") {
  const session = await sessionStorage.getSession();
  session.set(USER_SESSION_KEY, userId);
  session.set(USER_ROLE_KEY, userRole);
  
  return redirect(redirectTo, {
    headers: {
      "Set-Cookie": await sessionStorage.commitSession(session),
    },
  });
}

// Destroy user session
export async function destroyUserSession(request: Request, redirectTo: string = "/") {
  const session = await getSession(request);
  return redirect(redirectTo, {
    headers: {
      "Set-Cookie": await sessionStorage.destroySession(session),
    },
  });
}

// Check if user is authenticated
export async function requireUser(request: Request, redirectTo: string = "/login") {
  const session = await getSession(request);
  const userId = session.get(USER_SESSION_KEY);
  
  if (!userId) {
    throw redirect(redirectTo);
  }
  
  return userId;
}

// Check user role
export async function requireUserRole(
  request: Request, 
  requiredRoles: string[], 
  redirectTo: string = "/"
) {
  const session = await getSession(request);
  const userId = session.get(USER_SESSION_KEY);
  const userRole = session.get(USER_ROLE_KEY);
  
  if (!userId || !userRole || !requiredRoles.includes(userRole)) {
    throw redirect(redirectTo);
  }
  
  return { userId, userRole };
}

// Check if user is admin
export async function requireAdmin(request: Request) {
  return requireUserRole(request, ["ADMIN"], "/unauthorized");
}

// Check if user is vendor
export async function requireVendor(request: Request) {
  return requireUserRole(request, ["VENDOR", "ADMIN"], "/unauthorized");
}

// Check if user is customer
export async function requireCustomer(request: Request) {
  return requireUserRole(request, ["CUSTOMER", "VENDOR", "ADMIN"], "/unauthorized");
}