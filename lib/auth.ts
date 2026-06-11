/**
 * Authentication and Authorization Module
 *
 * This module handles all authentication and authorization operations including:
 * - User login/registration and logout
 * - Session management using localStorage
 * - Role-based access control (RBAC)
 * - Permission checking utilities
 * - API communication with authentication endpoints
 *
 * Session Storage:
 * - User data is stored in localStorage under the key "demo-auth-session"
 * - Session is persisted client-side for offline access to user info
 * - Cookies are used for server-side session validation (credentials: 'include')
 *
 * Permissions Model:
 * - Users have both individual permissions and role-based permissions
 * - Roles include: admin, developer, user
 * - Helper functions check both user-level and role-level permissions
 */

// Import centralized API routes
import { apiRoutes } from "./apiRoutes";

/**
 * Permission type representing a named permission
 * Example: { id: 1, name: 'device:manage:any' }
 */
export type Permission = {
  id: number;
  name: string;
};

/**
 * Role type with associated permissions
 * Example: { id: 1, name: 'admin', permissions: [...] }
 */
export type Role = {
  id: number;
  name: string;
  permissions: Permission[];
};

/**
 * SessionUser type for authenticated user session data
 * Contains user identity info and permission/role details
 */
export type SessionUser = {
  id: number | string;
  email: string;
  username?: string;
  /** Deprecated: Keep for backward compatibility with older backends */
  is_admin?: boolean;
  /** User's assigned role with its permissions */
  role?: { id: number; name: string; permissions: Permission[] };
  /** Individual permissions assigned directly to the user */
  userPermissions?: Permission[];
};

/** LocalStorage key for storing the user session */
const SESSION_KEY = process.env.NEXT_PUBLIC_SESSION_KEY || "demo-auth-session";

/**
 * Type for API response with successful data
 * Wraps the actual response data in status/data structure
 */
type ApiSuccess<T> = {
  status: string;
  data: T;
};

/**
 * Custom error class for API request failures
 * Provides status code and error message
 */
export class ApiRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Check if code is running in browser environment
 * @returns true if window object exists, false on server
 */
function isBrowser() {
  return typeof window !== "undefined";
}

/**
 * Extract error message from API response payload
 * Checks for both 'error' and 'message' fields
 *
 * @param payload - The parsed API response
 * @param fallback - Fallback message if no error found
 * @returns Error message string
 */
function readErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== "object") return fallback;

  const maybe = payload as { error?: string; message?: string };
  if (maybe.error) return maybe.error;
  if (maybe.message) return maybe.message;
  return fallback;
}

/**
 * Generic function to make authenticated API requests
 *
 * Features:
 * - Automatically includes credentials (for cookie-based auth)
 * - Sets Content-Type header
 * - Handles response parsing
 * - Throws ApiRequestError on failure
 *
 * @template T - The type of data in the response
 * @param url - API endpoint URL
 * @param init - Optional RequestInit options (method, body, headers, etc.)
 * @returns Parsed response data of type T
 * @throws ApiRequestError if the request fails
 *
 */
async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "include", // Include cookies for server-side session validation
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Response wasn't JSON (e.g., 204 No Content)
    payload = null;
  }

  if (!response.ok) {
    throw new ApiRequestError(response.status, readErrorMessage(payload, "Request failed."));
  }

  return payload as T;
}

// ============================================================================
// Session Management Functions
// ============================================================================

/**
 * Retrieve the current user session from localStorage
 *
 * @returns SessionUser object if valid session exists, null otherwise
 *
 */
export function readSessionUser(): SessionUser | null {
  if (!isBrowser()) return null;

  const value = window.localStorage.getItem(SESSION_KEY);
  if (!value) return null;

  try {
    return JSON.parse(value) as SessionUser;
  } catch {
    // Corrupted session data, return null
    return null;
  }
}

/**
 * Save a user session to localStorage
 *
 * This persists the user data client-side so it's available
 * even if the page is refreshed or closed/reopened.
 *
 * @param user - The SessionUser object to save
 *
 */
export function saveSessionUser(user: SessionUser) {
  if (!isBrowser()) return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

/**
 * Clear the user session from localStorage
 * Called on logout to remove all stored authentication data
 *
 */
export function clearSessionUser() {
  if (!isBrowser()) return;
  window.localStorage.removeItem(SESSION_KEY);
}

// ============================================================================
// Authentication API Functions
// ============================================================================

/**
 * Register a new user account
 *
 * @param email - User's email address
 * @param password - User's password
 * @param username - Optional username (display name)
 * @returns The newly created SessionUser object
 * @throws ApiRequestError if registration fails
 *
 */
export async function registerUser(email: string, password: string, username?: string) {
  const payload = await apiRequest<ApiSuccess<SessionUser>>(apiRoutes.auth.register, {
    method: "POST",
    body: JSON.stringify({ email, password, username }),
  });

  return payload.data;
}

/**
 * Authenticate a user with email and password
 *
 * Process:
 * 1. Send login credentials to API
 * 2. Fetch current user data (which populates server session)
 * 3. Save session to localStorage
 * 4. Return user object
 *
 * Server sets authentication cookie which is automatically
 * included in subsequent requests via credentials: 'include'
 *
 * @param email - User's email address
 * @param password - User's password
 * @returns The authenticated SessionUser object
 * @throws ApiRequestError if login fails
 *
 */
export async function loginUser(email: string, password: string) {
  await apiRequest<ApiSuccess<SessionUser>>(apiRoutes.auth.login, {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  
  // After successful login, fetch user data and save to localStorage
  const userData = await getCurrentUser();
  return userData;
}

/**
 * Fetch current authenticated user from the server
 *
 * This endpoint requires an active server session (via cookie).
 * Updates localStorage with current user data.
 *
 * Handles backend inconsistencies:
 * - Some responses use 'user' instead of 'username'
 * - Ensures user always has a role (defaults to 'user' role)
 *
 * @returns The current SessionUser object
 * @throws ApiRequestError if user is not authenticated
 *
 */
export async function getCurrentUser() {
  const payload = await apiRequest<ApiSuccess<{
    id: string | number;
    email: string;
    user?: string; // Backend sometimes returns 'user' instead of 'username'
    username?: string;
    role?: { id: number; name: string; permissions: Permission[] };
    userPermissions?: Permission[];
  }>>(apiRoutes.auth.me, {
    method: 'GET',
    credentials: 'include',
  });

  const user = payload.data;

  // Handle backend inconsistency: sometimes returns 'user' instead of 'username'
  if (user.user && !user.username) {
    user.username = user.user;
  }

  // Default roles if none provided by backend
  if (!user.role) {
    user.role = { id: 3, name: 'user', permissions: [] };
  }

  saveSessionUser(user as SessionUser);
  return user as SessionUser;
}

/**
 * Logout the current user
 *
 * Process:
 * 1. Call logout endpoint to invalidate server session
 * 2. Clear localStorage session (even if endpoint fails)
 * 3. Clears authentication cookie on server
 *
 * Silently continues even if logout endpoint fails,
 * ensuring local session is always cleared.
 *
 */
export async function logoutUser() {
  try {
    await apiRequest<ApiSuccess<unknown>>(apiRoutes.auth.logout, {
      method: "POST",
    });
  } catch (error) {
    // If logout fails (e.g., user not logged in on server), just clear local session
    // Silently ignore and continue with local cleanup
    console.debug("Logout request failed:", error);
  } finally {
    // Always clear local session, regardless of server response
    clearSessionUser();
  }
}

// ============================================================================
// Permission and Role Checking Functions
// ============================================================================

/**
 * Check if user has a specific permission
 *
 * Checks both:
 * 1. User-level permissions (individual permissions assigned to user)
 * 2. Role-level permissions (permissions granted by user's role)
 *
 * @param user - The SessionUser object to check (can be null)
 * @param permissionName - The permission name to check (e.g., 'device:manage:any')
 * @returns true if user has the permission, false otherwise
 *
 */
export function hasPermission(user: SessionUser | null | undefined, permissionName: string): boolean {
  if (!user) return false;

  // Check user permissions first
  if (user.userPermissions?.some(p => p.name === permissionName)) {
    return true;
  }

  // Check role permissions
  if (user.role?.permissions.some(p => p.name === permissionName)) {
    return true;
  }

  return false;
}

/**
 * Check if user has a specific role
 *
 * @param user - The SessionUser object to check (can be null)
 * @param roleName - The role name to check (e.g., 'admin', 'developer', 'user')
 * @returns true if user has the role, false otherwise
 *
 */
export function hasRole(user: SessionUser | null | undefined, roleName: string): boolean {
  if (!user) return false;
  return user.role?.name===roleName;
}

/**
 * Check if user is an admin
 *
 * @param user - The SessionUser object to check
 * @returns true if user has admin role, false otherwise
 *
 */
export function isAdmin(user: SessionUser | null | undefined): boolean {
  return hasRole(user, 'admin');
}

/**
 * Check if user has developer or admin role
 * Developers can manage devices and advanced features
 *
 * @param user - The SessionUser object to check
 * @returns true if user is developer or admin, false otherwise
 *
 */
export function isDeveloper(user: SessionUser | null | undefined): boolean {
  return hasRole(user, 'developer') || hasRole(user, 'admin');
}

/**
 * Check if user is developer but NOT admin
 * Useful for features only available to developers
 *
 * @param user - The SessionUser object to check
 * @returns true if user is developer and not admin, false otherwise
 */
export function isOnlyDeveloper(user: SessionUser | null | undefined): boolean {
  return hasRole(user, 'developer') && !hasRole(user, 'admin');
}

/**
 * Check if user can manage users (admin only)
 *
 * @param user - The SessionUser object to check
 * @returns true if user can manage other users, false otherwise
 */
export function canManageUsers(user: SessionUser | null | undefined): boolean {
  return hasPermission(user, 'user:manage:any') || isAdmin(user);
}

/**
 * Check if user can manage devices
 * Developers and admins can manage devices
 *
 * @param user - The SessionUser object to check
 * @returns true if user can manage devices, false otherwise
 *
 */
export function canManageDevices(user: SessionUser | null | undefined): boolean {
  return hasPermission(user, 'device:manage:any') || isDeveloper(user);
}

/**
 * Check if user can delete devices
 *
 * @param user - The SessionUser object to check
 * @returns true if user can delete devices, false otherwise
 *
 */
export function canDeleteDevices(user: SessionUser | null | undefined): boolean {
  return hasPermission(user, 'device:delete:any') || isAdmin(user);
}
