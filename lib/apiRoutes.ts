/**
 * Centralized API Routes Configuration
 *
 * This file defines all API endpoint routes used throughout the dashboard.
 * Centralizing routes here provides:
 * - Single source of truth for all API URLs
 * - Easy maintenance when backend URLs change
 * - Type-safe route references throughout the application
 * - Clear overview of all available API endpoints
 *
 * Architecture:
 * API routes are organized by resource type for better maintainability.
 * Dynamic routes (with parameters) are implemented as functions.
 * Static routes are simple string constants.
 *
 * Base URL Configuration:
 * All routes use the base URL defined in the environment variable NEXT_PUBLIC_API_BASE_URL.
 * This allows for easy switching between development and production environments.
 *
 * usage:
 * import { apiRoutes } from "@/lib/apiRoutes";
 * const loginUrl = apiRoutes.auth.login; // Static route
 * const deviceUrl = apiRoutes.device.getById("123"); // Dynamic route with parameter
 *
 * Note:
 * - Ensure that the backend API endpoints match the routes defined here.
 * - Update this file whenever new API endpoints are added or existing ones are modified.
 */



/**
 * Central registry of all API routes
 * Organized by resource type (auth, user, device, etc.)
 */
// Normalized API base used for all routes. When NEXT_PUBLIC_API_BASE_URL is
// not set the BASE will be an empty string which results in relative paths
// (e.g. `/auth/logout`) — this prevents the literal placeholder values and
// avoids accidental requests to `<PLACEHOLDER_API_BASE_URL>`.
const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export const apiRoutes = {
  // ============================================================================
  // Authentication Routes
  // User authentication, registration, profile management
  // ============================================================================
  // Use a normalized base URL. If NEXT_PUBLIC_API_BASE_URL is not defined,
  // fall back to a relative path so requests go to the current origin (e.g. /auth/logout).
  // This prevents literal placeholders like "<PLACEHOLDER_API_BASE_URL>" from being used
  // when the environment variable isn't set at build time.
  auth: {
    login: `${BASE}/auth/login`,
    logout: `${BASE}/auth/logout`,
    register: `${BASE}/auth/register`,
    me: `${BASE}/auth/user/me`, // Get current authenticated user
    update: `${BASE}/auth/user/update`, // Update user profile
    delete: `${BASE}/auth/user/delete`, // Delete user account
  },

  // ============================================================================
  // User Management Routes
  // Endpoints for managing users (admin only)
  // ============================================================================
  user: {
    all: `${BASE}/auth/user/all`, // List all users
  },

  // ============================================================================
  // Role Management Routes
  // Endpoints for managing roles and their permissions
  // ============================================================================
  role: {
    all: `${BASE}/auth/role/all`, // Get all available roles
    get: (id: string) => `${BASE}/auth/role/get/${id}`, // Get specific role
    create: `${BASE}/auth/role/create`, // Create new role
    update: `${BASE}/auth/role/update`, // Update role
    delete: `${BASE}/auth/role/delete`, // Delete role
  },

  // ============================================================================
  // API Token Routes
  // Endpoints for managing API tokens for programmatic access
  // ============================================================================
  apiToken: {
    create: `${BASE}/auth/api-token/create`, // Create new API token
    delete: `${BASE}/auth/api-token/delete`, // Delete API token
    all: `${BASE}/auth/api-token/all`, // Get all tokens
    own: `${BASE}/auth/api-token/own`, // Get current user's tokens
    get: (id: string) => `${BASE}/auth/api-token/get/${id}`, // Get specific token
  },

  // ============================================================================
  // Device Routes
  // Endpoints for managing IoT devices
  // ============================================================================
  device: {
    all: `${BASE}/device/all`, // List all devices (across all users)
    own: `${BASE}/device/own`, // List user's own devices
    getById: (id: string) => `${BASE}/device/${id}`, // Get specific device
    create: `${BASE}/device/create`, // Register new device
    update: `${BASE}/device/update`, // Update device properties
    delete: (id: string) => `${BASE}/device/${id}/delete`, // Delete device
    protocols: `${BASE}/device/protocols`, // Get available communication protocols
    protocol: `${BASE}/device/protocol`, // Get protocol details
    refreshToken: (id: string) => `${BASE}/device/${id}/refresh-token`, // Refresh device auth token
    sensors: (id: string) => `${BASE}/device/${id}/sensors/`, // Get device's sensors
    sensorUpdate: (id: string) => `${BASE}/device/${id}/sensor/update`, // Update sensor description
  },

  // ============================================================================
  // Data/Measurement Routes
  // Endpoints for submitting and retrieving device measurement data
  // ============================================================================
  data: {
    add: (id: string) => `${BASE}/data/${id}/add`, // Add new measurement data
    get: (id: string) => `${BASE}/data/${id}/get`, // Get measurement data for device
    unitGet: `${BASE}/data/unit/get`, // Get available measurement units
    unitAdd: `${BASE}/data/unit/add`, // Add new measurement unit
  },

  // ============================================================================
  // Saved Measurement Routes
  // Endpoints for managing saved measurement configurations
  // ============================================================================
  savedMeasurement: {
    create: `${BASE}/saved-measurement/create`, // Save new measurement config
    update: `${BASE}/saved-measurement/update`, // Update saved measurement
    get: (id: string) => `${BASE}/saved-measurement/${id}`, // Get specific saved measurement
    all: `${BASE}/saved-measurement/all`, // Get all saved measurements
    delete: `${BASE}/saved-measurement/delete`, // Delete saved measurement
  },

  // ============================================================================
  // Group Routes
  // Endpoints for organizing devices into groups
  // ============================================================================
  group: {
    create: `${BASE}/group/create`, // Create new group
    addDevice: `${BASE}/group/add-device`, // Add device to group
    removeDevice: `${BASE}/group/remove-device`, // Remove device from group
    delete: `${BASE}/group/delete`, // Delete group
    update: `${BASE}/group/update`, // Update group properties
    all: `${BASE}/group/all`, // List all groups
    byId: (id: string) => `${BASE}/group/${id}`, // Get specific group
    own: `${BASE}/group/own`, // Get user's own groups
    user: `${BASE}/group/user-created`, // Get groups created by users
    dev: `${BASE}/group/dev-created`, // Get groups created by developers
  },

  // ============================================================================
  // MQTT Routes
  // Endpoints for MQTT authentication and real-time communication
  // ============================================================================
  mqtt: {
    auth: `${BASE}/mqtt/auth`, // Authenticate MQTT broker connection
  },
};

/**
 * Helper function to construct dynamic routes
 *
 * For routes that require parameters, use the route function directly.
 * Routes are implemented as functions and automatically handle parameter substitution.
 *
 */
export default apiRoutes;
