/**
 * Change Password Page
 *
 * Allows authenticated users to update their password.
 * Performs extensive client-side and server-side validation:
 * - Current password must be correct
 * - New password minimum 6 characters
 * - New password confirmation must match
 * - New password must be different from current password
 * - Shows success message and redirects after password change
 *
 * Features:
 * - Form validation with detailed error messages
 * - Current password requirement
 * - New password confirmation matching
 * - Auto-redirect to account page after 2 seconds
 * - Cancel button to return to account page
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { ApiRequestError } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";

export default function ChangePasswordPage() {
  const router = useRouter();
  // Get current user session and logout handler
  const { session, loading, handleLogout } = useSessionUser();

  // Form field states
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Error and success messages
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Loading state during password change
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * Handle password change form submission with comprehensive validation
   *
   * Validates:
   * - All fields are filled
   * - New password is minimum 6 characters
   * - New password matches confirmation
   * - New password is different from current password
   *
   * On success, clears form and redirects to account page after 2 seconds.
   *
   * @param e - Form submission event
   */
  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Client-side validation checks
    if (!currentPassword) {
      setError("Current password is required");
      return;
    }

    if (!newPassword) {
      setError("New password is required");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match");
      return;
    }

    if (currentPassword === newPassword) {
      setError("New password must be different from current password");
      return;
    }

    setIsSubmitting(true);

    try {
      // Call API to update password with current credentials
      const response = await fetch(apiRoutes.auth.update, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id: session?.id,
          email: session?.email,
          password: currentPassword,
          newpassword: newPassword,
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
          data?.error || data?.message || "Failed to change password"
        );
      }

      // Password changed successfully
      setSuccess("Password changed successfully!");
      // Clear form fields
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      // Redirect to account page after 2 second delay
      setTimeout(() => {
        router.push("/auth/account");
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setIsSubmitting(false);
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
      {/* Side navigation menu */}
      <SideMenu onLogout={handleLogout} session={session} />

      {/* Main content area with form */}
      <div className="flex-1">
        <div className="pt-8 pl-8">
          {/* Page title */}
          <h1 className="px-12 text-3xl font-semibold text-(--text-primary) mb-8">
            Change Password
          </h1>

          {/* Form container with dark background */}
          <div className="px-12 my-[20px] bg-(--card-bg-primary) rounded-lg p-8">
            <form onSubmit={handleChangePassword} className="space-y-6">
              {/* Current password field */}
              <div>
                <label className="block text-sm font-medium text-(--text-muted-dark) mb-2">
                  Current Password:
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-lg text-(--text-primary-dark) placeholder-(--text-muted) focus:outline-none focus:border-(--input-border-focus)"
                  placeholder="Enter current password"
                  required
                />
              </div>

              {/* New password field */}
              <div>
                <label className="block text-sm font-medium text-(--text-muted-dark) mb-2">
                  New Password:
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-lg text-(--text-primary-dark) placeholder-(--text-muted) focus:outline-none focus:border-(--input-border-focus)"
                  placeholder="Enter new password"
                  required
                />
                <p className="text-xs text-(--text-muted) mt-1">Must be at least 6 characters</p>
              </div>

              {/* Confirm password field */}
              <div>
                <label className="block text-sm font-medium text-(--text-muted-dark) mb-2">
                  Confirm New Password:
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-lg text-(--text-primary-dark) placeholder-(--text-muted) focus:outline-none focus:border-(--input-border-focus)"
                  placeholder="Confirm new password"
                  required
                />
              </div>

              {/* Error message display */}
              {error && (
                <div className="p-3 rounded-lg text-sm" style={{ backgroundColor: "var(--btn-danger-bg-dark)", borderColor: "var(--btn-danger-bg)", color: "var(--text-error-dark)", border: "1px solid var(--btn-danger-bg)" }}>
                  {error}
                </div>
              )}

              {/* Success message display */}
              {success && (
                <div className="p-3 rounded-lg text-sm" style={{ backgroundColor: "var(--btn-success-bg)", color: "white", border: "1px solid var(--btn-success-bg-hover)" }}>
                  {success}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-4 pt-4">
                {/* Submit button - disabled during submission */}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  style={{ backgroundColor: "var(--btn-primary-bg)" }}
                  onMouseEnter={(e) => !isSubmitting && (e.currentTarget.style.backgroundColor = "var(--btn-primary-bg-hover)")}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-primary-bg)"}
                >
                  {isSubmitting ? "Changing..." : "Change Password"}
                </button>
                {/* Cancel button - returns to account page */}
                <button
                  type="button"
                  onClick={() => router.push("/auth/account")}
                  className="px-6 py-2 text-(--btn-secondary-text) rounded-lg transition-colors"
                  style={{ backgroundColor: "var(--btn-secondary-bg)" }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--btn-secondary-bg-hover)"}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-secondary-bg)"}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
