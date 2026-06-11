/**
 * Account Information Page
 *
 * Displays authenticated user's account details.
 * Shows username, email, and account ID (with password protection).
 * Provides navigation to password change and account deletion pages.
 *
 * Features:
 * - Display account name/username
 * - Display account email
 * - Password-protected account ID viewing
 * - Links to change password and delete account
 * - Verification uses same API endpoint with matching passwords
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiRequestError } from "@/lib/auth";
import { apiRoutes } from "@/lib/apiRoutes";

export default function AccountPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();

  // Track whether account ID is currently visible
  const [showId, setShowId] = useState(false);

  // Password input for ID verification
  const [idPassword, setIdPassword] = useState("");

  // Error message from password verification
  const [idError, setIdError] = useState<string | null>(null);

  // Loading state during password verification
  const [isVerifyingId, setIsVerifyingId] = useState(false);

  /**
   * Verify password before showing account ID
   *
   * Uses auth.update API endpoint with same password for both old and new password.
   * This verifies the password without changing it.
   * Clears password from memory after successful verification for security.
   *
   * @param e - Form submission event
   */
  async function handleVerifyPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIdError(null);

    if (!idPassword) {
      setIdError("Password is required");
      return;
    }

    setIsVerifyingId(true);

    try {
      // Use the update endpoint to verify password (same password for both fields)
      const response = await fetch(apiRoutes.auth.update, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id: session?.id,
          email: session?.email,
          password: idPassword,
          newpassword: idPassword, // Same password to verify without changing
        }),
      });

      let data;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        throw new ApiRequestError(
          response.status,
          data?.error || data?.message || "Password verification failed"
        );
      }

      // Password verification successful, show the ID and clear password from memory
      setShowId(true);
      setIdPassword(""); // Clear password immediately after verification
    } catch (err) {
      setIdError(err instanceof Error ? err.message : "Password verification failed");
    } finally {
      setIsVerifyingId(false);
    }
  }

  // Show loading spinner while checking authentication
  if (loading) {
    return <LoadingSpinner />;
  }

  // Don't render if not authenticated
  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-(--page-bg) flex">
      {/* Sidebar navigation */}
      <SideMenu onLogout={handleLogout} session={session} />

      {/* Main content area */}
      <div className="flex-1">
        <div className="pt-8 px-12">
          {/* Page title */}
          <h1 className="text-3xl font-semibold text-(--text-primary) mb-8">
            Account Information
          </h1>

          {/* Account details card */}
          <div className="my-[20px] bg-(--card-bg-primary) rounded-lg p-8">
            <div className="space-y-4">
              {/* Account username/name field */}
              <div>
                <label className="block text-sm font-medium text-(--text-secondary) mb-2">
                  Account name:
                </label>
                <p className="text-lg text-(--text-primary)">
                  {session.username || "N/A"}
                </p>
              </div>

              {/* Account email field */}
              <div>
                <label className="block text-sm font-medium text-(--text-secondary) mb-2">
                  Account email:
                </label>
                <p className="text-lg text-(--text-primary)">
                  {session.email}
                </p>
              </div>

              {/* Password-protected account ID field */}
              <div>
                <label className="block text-sm font-medium text-(--text-secondary) mb-2">
                  Account ID:
                </label>
                {showId ? (
                  // ID is visible - shows ID with hide button
                    <div className="flex items-center justify-between">
                      <p className="text-lg text-(--text-primary)">
                      {session.id}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowId(false)}
                        className="text-sm text-(--text-muted) hover:text-(--text-muted-dark) transition-colors"
                    >
                      Hide
                    </button>
                  </div>
                ) : (
                  // ID is hidden - shows password verification form
                    <form onSubmit={handleVerifyPassword} className="space-y-3">
                    <input
                      type="password"
                      value={idPassword}
                      onChange={(e) => setIdPassword(e.target.value)}
                        className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-lg text-(--text-primary-dark) placeholder-(--text-muted) focus:outline-none focus:border-(--input-border-focus)"
                      placeholder="Enter password to view ID"
                      required
                    />
                    {idError && (
                        <p className="text-xs text-(--text-error)">{idError}</p>
                    )}
                    <div className="flex gap-2">
                        <button
                        type="submit"
                        disabled={isVerifyingId}
                          className="px-4 py-2 bg-(--btn-secondary-bg) text-(--btn-secondary-text) rounded-lg hover:bg-(--btn-secondary-bg-hover) disabled:opacity-50 text-sm transition-colors"
                      >
                        {isVerifyingId ? "Verifying..." : "View ID"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Account management buttons */}
              <div className="pt-8 space-y-3 border-t border-(--border-tertiary) mt-8">
              {/* Change password button */}
              <button
                type="button"
                onClick={() => router.push("/auth/change-password")}
                  className="w-full px-6 py-2 bg-(--card-bg-dark) text-white rounded-lg hover:bg-(--btn-secondary-bg-hover) transition-colors"
              >
                Change Password
              </button>
              {/* Delete account button */}
              <button
                type="button"
                onClick={() => router.push("/auth/delete-account")}
                  className="w-full px-6 py-2 bg-(--btn-danger-bg-dark) text-white rounded-lg hover:bg-(--btn-danger-bg-hover-dark) transition-colors"
              >
                Delete Account
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
