"use client";

// Delete Account Page - Allows users to permanently delete their account
// Requires double confirmation: typing "CONFIRM", entering account ID, and password
// Logs out user first (API protection), then deletes the account
// This is an irreversible action with multiple safety checks

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiRequestError } from "@/lib/auth";
import { apiRoutes } from "@/lib/apiRoutes";

export default function DeleteAccountPage() {
    const router = useRouter();
    // Get current user session and logout handler
    const { session, loading, handleLogout } = useSessionUser();
    const [confirmText, setConfirmText] = useState("");
    const [accountId, setAccountId] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Validation: all three conditions must be met to enable delete button
    // - Confirmation text must be exactly "CONFIRM"
    // - Account ID must match current user's ID
    // - Password must be provided
    const isFormValid = confirmText === "CONFIRM" && accountId && password && accountId === session?.id?.toString();

    // Handle account deletion with validation and logout flow
    async function handleDeleteAccount(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError(null);

        // Validation checks before API call

        setIsDeleting(true);

         try {
             // Step 1: Logout the user first (API protection against deleting while logged in)
             await handleLogout();

             // Step 2: Delete the account using DELETE method with credentials
             const response = await fetch(apiRoutes.auth.delete, {
                 method: "DELETE",
                 headers: {
                     "Content-Type": "application/json",
                 },
                 credentials: "include",
                 body: JSON.stringify({
                     id: session?.id,
                     password: password,
                 }),
             });

            // Parse response with error handling
            let data;
            try {
                data = await response.json();
            } catch {
                data = null;
            }

            if (!response.ok) {
                throw new ApiRequestError(
                    response.status,
                    data?.error || data?.message || "Failed to delete account"
                );
            }

            // Account deleted successfully, redirect to login
            router.replace("/");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to delete account");
        } finally {
            setIsDeleting(false);
        }
    }

    if (loading) {
        return <LoadingSpinner />;
    }

    if (!session) {
        return null;
    }

    return (
        <div className="min-h-screen flex" style={{ backgroundColor: "var(--page-bg)" }}>
            {/* Side navigation menu */}
            <SideMenu onLogout={handleLogout} session={session} />

            {/* Main content area */}
            <div className="flex-1">
                <div className="pt-8 pl-8">
                    <h1 className="px-12 text-3xl font-semibold mb-8" style={{ color: "var(--text-primary)" }}>
                        Delete Account
                    </h1>

                    {/* Form container with dark background */}
                    <div className="px-12 my-[20px] rounded-lg p-8" style={{ backgroundColor: "var(--card-bg-primary)" }}>
                        {/* Warning message section */}
                        <div className="mb-8">
                            <h2 className="text-xl font-semibold mb-4" style={{ color: "var(--text-error)" }}>
                                Are you sure you want to delete your account?
                            </h2>
                            <p className="mb-4" style={{ color: "var(--text-muted-dark)" }}>
                                This action cannot be undone. Your account and all associated data will be permanently deleted.
                            </p>
                        </div>

                        {/* Deletion confirmation form */}
                        <form onSubmit={handleDeleteAccount} className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted-dark)" }}>
                                    Account ID:
                                </label>
                                <input
                                    type="text"
                                    value={accountId}
                                    onChange={(e) => setAccountId(e.target.value)}
                                    className="w-full px-4 py-2 rounded-lg focus:outline-none border"
                                    style={{ backgroundColor: "var(--input-bg-dark)", borderColor: "var(--input-border)", color: "var(--text-primary-dark)" }}
                                    placeholder="Enter your account ID"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted-dark)" }}>
                                    Password:
                                </label>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full px-4 py-2 rounded-lg focus:outline-none border"
                                    style={{ backgroundColor: "var(--input-bg-dark)", borderColor: "var(--input-border)", color: "var(--text-primary-dark)" }}
                                    placeholder="Enter your password"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted-dark)" }}>
                                    Type CONFIRM to delete your account:
                                </label>
                                <input
                                    type="text"
                                    value={confirmText}
                                    onChange={(e) => setConfirmText(e.target.value)}
                                    className="w-full px-4 py-2 rounded-lg focus:outline-none border"
                                    style={{ backgroundColor: "var(--input-bg-dark)", borderColor: "var(--input-border)", color: "var(--text-primary-dark)" }}
                                    placeholder="Type CONFIRM"
                                    required
                                />
                                <p className="text-xs mt-1" style={{ color: "var(--text-muted-dark)" }}>
                                    {confirmText.length > 0 && confirmText !== "CONFIRM" ? "Text must be exactly 'CONFIRM'" : ""}
                                </p>
                            </div>

                            {error && (
                                // Error message displayed in red box
                                <div className="p-3 rounded-lg text-sm" style={{ backgroundColor: "var(--btn-danger-bg-dark)", borderColor: "var(--btn-danger-bg)", color: "var(--text-error-dark)", border: "1px solid var(--btn-danger-bg)" }}>
                                    {error}
                                </div>
                            )}

                            {/* Action buttons - delete disabled until all fields are valid */}
                            <div className="flex gap-4 pt-4">
                                <button
                                    type="submit"
                                    disabled={!isFormValid || isDeleting}
                                    className="px-6 py-2 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                    style={{ backgroundColor: "var(--btn-danger-bg)" }}
                                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--btn-danger-bg-hover)"}
                                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-danger-bg)"}
                                >
                                    {isDeleting ? "Deleting..." : "Delete Account"}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => router.push("/auth/account")}
                                    className="px-6 py-2 text-white rounded-lg transition-colors"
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
