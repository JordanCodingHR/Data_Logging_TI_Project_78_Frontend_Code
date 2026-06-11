/**
 * User Management Page
 *
 * Admin-only page for managing users in the system.
 * Requires admin role (canManageUsers permission).
 *
 * Features:
 * - View all users in sortable table
 * - Inline edit panel for each user
 * - Change user role via dropdown
 * - Delete users with confirmation
 * - Sort users by ID, email, username, or role
 * - Per-user loading and error states
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";
import { canManageUsers } from "@/lib/auth";
import React from "react";

/**
 * Role data type
 * Represents a user role with its ID and name
 */
type Role = { id: number; name: string };

/**
 * User data type
 * Represents a user with identity, role, and admin flag
 */
type User = {
  id: string;
  username: string | null;
  email: string;
  is_admin: boolean;
  role?: { id: number; name: string; permissions: Array<{ id: number; name: string }> };
};

export default function UserManagementPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();

  // List of all users fetched from the server
  const [users, setUsers] = useState<User[]>([]);

  // List of all available roles for user role assignment
  const [roles, setRoles] = useState<Role[]>([]);

  // Loading state while fetching users and roles
  const [fetchLoading, setFetchLoading] = useState(false);

  // ──── Sorting State ────────────────────────────────────────────
  // Field to sort users by (id, email, username, or role)
  const [sortField, setSortField] = useState<"id" | "email" | "username" | "role">("email");

  // Sort direction (ascending or descending)
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // ──── Edit Panel State ────────────────────────────────────────
  // Track which user has the edit panel open
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  // Track selected role in the role dropdown for each user
  const [selectedRoleId, setSelectedRoleId] = useState<Record<string, number>>({});

  // ──── Action States (per-user) ─────────────────────────────────
  // Loading state for role change or delete operations
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});

  // Error messages for individual user actions
  const [actionError, setActionError] = useState<Record<string, string>>({});

  // Success messages for individual user actions
  const [actionSuccess, setActionSuccess] = useState<Record<string, string>>({});

  // ─── Fetch Users ──────────────────────────────────────────────
  /**
   * Load all users from the server
   * Normalizes backend response (handles 'user' vs 'username' inconsistency)
   */
  useEffect(() => {
    // If the current user is not allowed to manage users, ensure any
    // fetchLoading state is cleared so the authorization redirect can run
    // and move the user back to the homepage.
    if (!canManageUsers(session)) {
      setFetchLoading(false);
      return;
    }

    async function fetchUsers() {
      setFetchLoading(true);
      try {
        const response = await fetch(apiRoutes.user.all, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });
        if (response.ok) {
          const data = await response.json();
          // Normalize user data - ensure username is null if not provided
          const mapped = data.data.map((user: {
            id: string; username?: string; email: string; is_admin: boolean;
            role?: { id: number; name: string; permissions: Array<{ id: number; name: string }> };
          }) => ({ ...user, username: user.username || null }));
          setUsers(mapped);
        }
      } catch (error) {
        console.error("Error fetching users:", error);
      } finally {
        setFetchLoading(false);
      }
    }

    fetchUsers();
  }, [session]);

  // ─── Fetch Roles ──────────────────────────────────────────────
  /**
   * Load all available roles from the server
   * Used to populate the role dropdown when editing users
   */
  useEffect(() => {
    if (!canManageUsers(session)) return;

    async function fetchRoles() {
      try {
        const response = await fetch(apiRoutes.role.all, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });
        if (response.ok) {
          const data = await response.json();
          setRoles(data.data || []);
        }
      } catch (error) {
        console.error("Error fetching roles:", error);
      }
    }

    fetchRoles();
  }, [session]);

  // ─── Authorization Check ──────────────────────────────────────
  /**
   * Redirect unauthorized users to the homepage
   * Prevents access to user management for non-admins
   */
  useEffect(() => {
    if (!loading && (!session || !canManageUsers(session))) {
      router.replace("/");
    }
  }, [session, loading, router]);

  // ─── Edit Panel Toggle ────────────────────────────────────────
  /**
   * Toggle the edit panel for a specific user
   * Initializes role dropdown with the user's current role
   * Clears any previous error/success messages
   */
  const toggleEditPanel = (userId: string, currentRoleId?: number) => {
    if (expandedUserId === userId) {
      setExpandedUserId(null);
      return;
    }
    setExpandedUserId(userId);
    if (currentRoleId !== undefined) {
      setSelectedRoleId(prev => ({ ...prev, [userId]: currentRoleId }));
    }
    setActionError(prev => ({ ...prev, [userId]: "" }));
    setActionSuccess(prev => ({ ...prev, [userId]: "" }));
  };

  // ─── Handle Role Change ───────────────────────────────────────
  /**
   * Update a user's role via the API
   * Handles loading state, error handling, and UI updates
   * Updates the user in the local state on success
   */
  const handleRoleChange = async (user: User) => {
    const newRoleId = selectedRoleId[user.id];
    setActionLoading(prev => ({ ...prev, [`role-${user.id}`]: true }));
    setActionError(prev => ({ ...prev, [user.id]: "" }));
    setActionSuccess(prev => ({ ...prev, [user.id]: "" }));

    try {
      const response = await fetch(apiRoutes.auth.update, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: user.id,
          role: newRoleId,
        }),
      });

      if (response.ok) {
        // Update user in local state with new role info
        const newRole = roles.find(r => r.id === newRoleId);
        setUsers(prev => prev.map(u =>
            u.id === user.id
                ? { ...u, role: newRole ? { ...newRole, permissions: [] } : u.role }
                : u
        ));
        setActionSuccess(prev => ({ ...prev, [user.id]: "Role updated successfully." }));
        setExpandedUserId(null);
      } else {
        const data = await response.json();
        setActionError(prev => ({ ...prev, [user.id]: data.error || "Failed to update role." }));
      }
    } catch {
      setActionError(prev => ({ ...prev, [user.id]: "An unexpected error occurred." }));
    } finally {
      setActionLoading(prev => ({ ...prev, [`role-${user.id}`]: false }));
    }
  };

  // ─── Handle Delete User ───────────────────────────────────────
  /**
   * Delete a user after confirmation
   * Removes the user from the local state on success
   * Displays confirmation dialog to prevent accidental deletion
   */
  const handleDeleteUser = async (user: User) => {
    // Confirmation dialog before deletion
    if (!confirm(`Are you sure you want to delete "${user.email}"? This cannot be undone.`)) return;

    setActionLoading(prev => ({ ...prev, [`delete-${user.id}`]: true }));
    setActionError(prev => ({ ...prev, [user.id]: "" }));

    try {
      const response = await fetch(apiRoutes.auth.delete, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: user.id,
        }),
      });

      if (response.ok) {
        // Remove deleted user from local state
        setUsers(prev => prev.filter(u => u.id !== user.id));
        setExpandedUserId(null);
      } else {
        const data = await response.json();
        setActionError(prev => ({ ...prev, [user.id]: data.error || "Failed to delete user." }));
      }
    } catch {
      setActionError(prev => ({ ...prev, [user.id]: "An unexpected error occurred." }));
    } finally {
      setActionLoading(prev => ({ ...prev, [`delete-${user.id}`]: false }));
    }
  };

  // ─── Sorting Function ─────────────────────────────────────────
  /**
   * Handle column header click to sort users
   * Toggle between ascending/descending order
   */
  const handleSort = (field: "id" | "email" | "username" | "role") => {
    if (sortField === field) {
      // Same field clicked - toggle sort direction
      setSortDirection(prev => (prev === "asc" ? "desc" : "asc"));
    } else {
      // Different field clicked - sort ascending by default
      setSortField(field);
      setSortDirection("asc");
    }
  };

  /**
   * Sort users based on current sort field and direction
   * Creates a new sorted array without mutating original
   */
  const sortedUsers = [...users].sort((a, b) => {
    let aValue = "";
    let bValue = "";

    // Get the values to compare based on sort field
    switch (sortField) {
      case "id":
        aValue = a.id;
        bValue = b.id;
        break;

      case "email":
        aValue = a.email ?? "";
        bValue = b.email ?? "";
        break;

      case "username":
        aValue = a.username ?? "";
        bValue = b.username ?? "";
        break;

      case "role":
        aValue = a.role?.name ?? "";
        bValue = b.role?.name ?? "";
        break;
    }

    // Perform locale-aware string comparison
    const comparison = aValue.localeCompare(bValue);

    // Apply sort direction
    return sortDirection === "asc"
        ? comparison
        : -comparison;
  });

  // ─── Authorization Guards ────────────────────────────────────
  // Show loading spinner while checking auth
  if (loading) return <LoadingSpinner />;

  // Render nothing if not authorized - useEffect will handle redirect
  if (!session || !canManageUsers(session)) return null;

  /**
   * Determine background color for role badges
   * Admin roles are red/danger, developers are green/success, others are management
   */
  const roleBg = (name?: string) => {
    if (name === "admin") return "var(--btn-danger-bg)";
    if (name === "developer") return "var(--btn-success-bg)";
    return "var(--btn-management-bg)";
  };

  return (
    // Main page container
    <div className="min-h-screen flex" style={{ backgroundColor: "var(--page-bg)" }}>
      {/* Sidebar navigation */}
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        {/* Page title */}
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold" style={{ color: "var(--text-primary)" }}>
            User Management
          </h1>
        </div>

        {/* Users table container */}
        <div className="mt-8 mb-4 ml-8 mr-8">
          <div className="rounded-lg p-4" style={{ backgroundColor: "var(--card-bg-primary)" }}>
            <h2 className="text-xl font-semibold mb-4" style={{ color: "var(--text-primary-dark)" }}>
              All Users
            </h2>

            {/* Loading or table content */}
            {fetchLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full" style={{ color: "var(--text-muted-dark)" }}>
                  {/* Table header with sortable columns */}
                  <thead>
                    <tr className="border-b" style={{ borderColor: "var(--border-secondary)" }}>
                      {/* Sort by ID column */}
                      <th className="text-left py-2 px-4">
                        <button
                          onClick={() => handleSort("id")}
                          className={`
                            flex items-center gap-1 font-semibold
                            cursor-pointer
                            transition-all duration-150
                            hover:opacity-80
                            hover:text-white
                            hover:underline
                            ${sortField === "id" ? "text-white" : ""}
                          `}
                        >
                          ID
                          {sortField === "id" && (
                            <span>{sortDirection === "asc" ? "↑" : "↓"}</span>
                          )}
                        </button>
                      </th>

                      {/* Sort by Email column */}
                      <th className="text-left py-2 px-4">
                        <button
                          onClick={() => handleSort("email")}
                          className={`
                            flex items-center gap-1 font-semibold
                            cursor-pointer
                            transition-all duration-150
                            hover:opacity-80
                            hover:text-white
                            hover:underline
                            ${sortField === "email" ? "text-white" : ""}
                          `}
                        >
                          Email
                          {sortField === "email" && (
                            <span>{sortDirection === "asc" ? "↑" : "↓"}</span>
                          )}
                        </button>
                      </th>

                      {/* Sort by Username column */}
                      <th className="text-left py-2 px-4">
                        <button
                          onClick={() => handleSort("username")}
                          className={`
                            flex items-center gap-1 font-semibold
                            cursor-pointer
                            transition-all duration-150
                            hover:opacity-80
                            hover:text-white
                            hover:underline
                            ${sortField === "username" ? "text-white" : ""}
                          `}
                        >
                          Username
                          {sortField === "username" && (
                            <span>{sortDirection === "asc" ? "↑" : "↓"}</span>
                          )}
                        </button>
                      </th>

                      {/* Sort by Role column */}
                      <th className="text-left py-2 px-4">
                        <button
                          onClick={() => handleSort("role")}
                          className={`
                            flex items-center gap-1 font-semibold
                            cursor-pointer
                            transition-all duration-150
                            hover:opacity-80
                            hover:text-white
                            hover:underline
                            ${sortField === "role" ? "text-white" : ""}
                          `}
                        >
                          Role
                          {sortField === "role" && (
                            <span>{sortDirection === "asc" ? "↑" : "↓"}</span>
                          )}
                        </button>
                      </th>

                      {/* Actions column */}
                      <th className="text-left py-2 px-4">Actions</th>
                    </tr>
                  </thead>

                  {/* Table body with user rows */}
                  <tbody>
                    {sortedUsers.map((user) => (
                      <React.Fragment key={user.id}>
                        {/* ── User data row ── */}
                        <tr
                          key={user.id}
                          className="border-b transition-colors"
                          style={{
                            borderColor: "var(--border-tertiary)",
                            backgroundColor: expandedUserId === user.id ? "var(--card-bg-secondary)" : "transparent",
                          }}
                          onMouseEnter={(e) => { if (expandedUserId !== user.id) e.currentTarget.style.backgroundColor = "var(--card-bg-secondary)"; }}
                          onMouseLeave={(e) => { if (expandedUserId !== user.id) e.currentTarget.style.backgroundColor = "transparent"; }}
                        >
                          {/* User ID cell - monospace font for better readability */}
                          <td className="py-2 px-4 font-mono text-sm break-all" style={{ color: "var(--text-primary-dark)" }}>{user.id}</td>

                          {/* Email cell */}
                          <td className="py-2 px-4" style={{ color: "var(--text-primary-dark)" }}>{user.email}</td>

                          {/* Username cell - shows N/A if not set */}
                          <td className="py-2 px-4" style={{ color: "var(--text-primary-dark)" }}>{user.username || "N/A"}</td>

                          {/* Role badge - color coded by role type */}
                          <td className="py-2 px-4">
                            <span className="px-2 py-1 rounded text-sm text-white" style={{ backgroundColor: roleBg(user.role?.name) }}>
                              {user.role?.name ?? "N/A"}
                            </span>
                          </td>

                          {/* Edit button - toggles the inline edit panel */}
                          <td className="py-2 px-4">
                            <button
                              onClick={() => toggleEditPanel(user.id, user.role?.id)}
                              className="px-3 py-1 rounded text-sm font-medium text-white transition-opacity"
                              style={{ backgroundColor: expandedUserId === user.id ? "var(--btn-secondary-bg)" : "var(--btn-management-bg)" }}
                            >
                              {expandedUserId === user.id ? "Close" : "Edit"}
                            </button>
                          </td>
                        </tr>

                        {/* ── Inline edit panel row ── */}
                        {/* Shows role change and delete options when expanded */}
                        {expandedUserId === user.id && (
                          <tr key={`edit-${user.id}`}>
                            <td
                              colSpan={5}
                              className="px-6 py-5"
                              style={{ backgroundColor: "var(--card-bg-secondary)", borderBottom: "2px solid var(--border-secondary)" }}
                            >
                              <div className="flex flex-col gap-4 max-w-2xl">
                                {/* Header showing which user is being edited */}
                                <p className="text-sm font-semibold" style={{ color: "var(--text-primary-dark)" }}>
                                  Editing: <span className="font-mono font-normal">{user.email}</span>
                                </p>

                                {/* Error message display */}
                                {actionError[user.id] && (
                                  <p className="text-sm" style={{ color: "var(--text-error)" }}>{actionError[user.id]}</p>
                                )}

                                {/* Success message display */}
                                {actionSuccess[user.id] && (
                                  <p className="text-sm" style={{ color: "var(--btn-success-bg)" }}>{actionSuccess[user.id]}</p>
                                )}

                                {/* ── Role change section ── */}
                                <div className="flex items-center gap-3">
                                  <label className="text-sm font-medium whitespace-nowrap" style={{ color: "var(--text-muted)" }}>
                                    Change role:
                                  </label>
                                  {/* Role dropdown */}
                                  <select
                                    value={selectedRoleId[user.id] ?? user.role?.id ?? ""}
                                    onChange={(e) => setSelectedRoleId(prev => ({ ...prev, [user.id]: Number(e.target.value) }))}
                                    className="flex-1 px-3 py-2 rounded-md text-sm"
                                    style={{
                                      backgroundColor: "var(--input-bg)",
                                      border: "1px solid var(--input-border)",
                                      color: "var(--text-primary-dark)",
                                    }}
                                  >
                                    <option value="" disabled>Select a role…</option>
                                    {roles.map(role => (
                                      <option key={role.id} value={role.id}>{role.name}</option>
                                    ))}
                                  </select>
                                  {/* Save role button - disabled if no change made */}
                                  <button
                                    onClick={() => handleRoleChange(user)}
                                    disabled={actionLoading[`role-${user.id}`] || selectedRoleId[user.id] === user.role?.id}
                                    className="px-4 py-2 rounded-md text-sm font-medium text-white disabled:opacity-50"
                                    style={{ backgroundColor: "var(--btn-success-bg)" }}
                                    onMouseEnter={(e) => { if (!actionLoading[`role-${user.id}`]) e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)"; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "var(--btn-success-bg)"; }}
                                  >
                                    {actionLoading[`role-${user.id}`] ? "Saving…" : "Save Role"}
                                  </button>
                                </div>

                                {/* ── Delete user section ── */}
                                <div
                                  className="flex items-center justify-between gap-4 pt-3 mt-1 border-t"
                                  style={{ borderColor: "var(--border-secondary)" }}
                                >
                                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                                    Permanently delete this user and all associated data.
                                  </p>
                                  {/* Delete button with confirmation */}
                                  <button
                                    onClick={() => handleDeleteUser(user)}
                                    disabled={actionLoading[`delete-${user.id}`]}
                                    className="px-4 py-2 rounded-md text-sm font-medium text-white whitespace-nowrap disabled:opacity-50"
                                    style={{ backgroundColor: "var(--btn-danger-bg)" }}
                                    onMouseEnter={(e) => { if (!actionLoading[`delete-${user.id}`]) e.currentTarget.style.backgroundColor = "var(--btn-danger-bg-hover)"; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "var(--btn-danger-bg)"; }}
                                  >
                                    {actionLoading[`delete-${user.id}`] ? "Deleting…" : "Delete User"}
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
