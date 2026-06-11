/**
 * Create Group Page
 *
 * Form for creating a new group. The page validates input, shows a
 * subtle warning for empty descriptions, and uses a two-step
 * confirmation flow before posting the create request.
 */

"use client";


import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";

export default function CreateGroupPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showEmptyDescriptionWarning, setShowEmptyDescriptionWarning] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  /**
   * Redirect unauthenticated users to login
   *
   * Runs after auth state resolves to avoid redirect during render.
   */
  useEffect(() => {
    if (!loading && !session) {
      router.replace("/auth/login");
    }
  }, [session, loading, router]);

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!session) {
    return null;
  }


  /**
   * Validate form and show confirmation
   *
   * Ensures a group name exists and shows an optional warning when the
   * description is empty. Does not perform creation until the user
   * confirms in the modal.
   */
  const handleConfirmClick = () => {
    setError(null);

    if (!groupName.trim()) {
      setError("Group name is required.");
      return;
    }

    // show a subtle warning if description is empty but still allow creation
    if (!groupDescription.trim()) {
      setShowEmptyDescriptionWarning(true);
    } else {
      setShowEmptyDescriptionWarning(false);
    }

    setShowConfirmation(true);
  };

  /**
   * Submit create group request
   *
   * Posts the group to the API and navigates back to the groups list on
   * success. Shows inline error messages on failure.
   */
  const handleCreateGroup = async () => {
    setError(null);
    setIsCreating(true);

    try {
      const response = await fetch(apiRoutes.group.create, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: groupName.trim(),
          description: groupDescription.trim(),
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        setError(errorData.error || "Failed to create group.");
        setShowConfirmation(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/groups");
      }, 2000);
    } catch (err) {
      console.error("Error creating group:", err);
      setError(err instanceof Error ? err.message : "An error occurred while creating the group.");
      setShowConfirmation(false);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-(--page-bg) flex">
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold text-(--text-primary)">Create New Group</h1>
        </div>

        {/* Create Group Form */}
        <div className="mt-8 ml-8 mr-8 max-w-md">
          <div className="bg-(--card-bg-primary) rounded-lg p-6 border border-(--border-secondary)">
            {success ? (
              <div className="mb-4 p-4 rounded-lg" style={{ backgroundColor: "var(--btn-success-bg)", color: "white" }}>
                <p className="font-medium">✓ Group created successfully! Redirecting...</p>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <label className="block text-(--text-muted) text-sm font-medium mb-2">
                    Group Name *
                  </label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="Enter group name"
                    className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) focus:outline-none focus:ring-2"
                    style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                    disabled={isCreating}
                  />
                </div>

                    <div className="mb-6">
                      <label className="block text-(--text-muted) text-sm font-medium mb-2">
                        Description (optional)
                      </label>
                      <textarea
                        value={groupDescription}
                        onChange={(e) => {
                          setGroupDescription(e.target.value);
                          // dynamically update warning visibility
                          setShowEmptyDescriptionWarning(!e.target.value.trim());
                        }}
                        placeholder="Enter a short description for the group (optional)"
                        className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) focus:outline-none focus:ring-2 h-24 resize-vertical"
                        style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                        disabled={isCreating}
                      />

                      {showEmptyDescriptionWarning && (
                        <p className="mt-2 text-sm text-(--warning-text)" style={{ color: "var(--warning-text)" }}>
                          Description is empty — this is optional but helps others understand the group.
                        </p>
                      )}
                    </div>

                {error && (
                  <div className="mb-4 p-3 rounded-lg" style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning-text)" }}>
                    <p className="text-sm font-medium">{error}</p>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={handleConfirmClick}
                    disabled={isCreating}
                    className="flex-1 px-4 py-2 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                    style={{ backgroundColor: "var(--btn-success-bg)" }}
                    onMouseEnter={(e) => !isCreating && (e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)")}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-success-bg)"}
                  >
                    {isCreating ? "Creating..." : "Confirm"}
                  </button>
                  <button
                    onClick={() => router.back()}
                    disabled={isCreating}
                    className="flex-1 px-4 py-2 bg-(--card-bg-secondary) hover:bg-(--border-secondary) text-(--text-primary-dark) font-medium rounded-lg transition-colors border border-(--border-secondary) disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Confirmation Modal */}
        {showConfirmation && !success && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-(--card-bg-primary) rounded-lg p-6 border border-(--border-secondary) w-full max-w-sm mx-4">
              <h3 className="text-lg font-semibold text-(--text-primary) mb-4">Confirm Group Creation</h3>

              <div className="mb-6 p-4 rounded-lg bg-(--card-bg-secondary)">
                <p className="text-sm text-(--text-muted) mb-1">Group Name:</p>
                <p className="text-(--text-primary-dark) font-medium">{groupName}</p>
              </div>

              <div className="mb-4 p-4 rounded-lg bg-(--card-bg-secondary)">
                <p className="text-sm text-(--text-muted) mb-1">Description:</p>
                <p className="text-(--text-primary-dark) font-medium">
                  {groupDescription.trim() ? groupDescription : <span className="text-sm text-(--text-muted)">(empty)</span>}
                </p>
              </div>

              <p className="text-(--text-primary-dark) mb-6 text-sm">
                Are you sure you want to create this group?
              </p>

              <div className="flex gap-3">
                <button
                  onClick={handleCreateGroup}
                  disabled={isCreating}
                  className="flex-1 px-4 py-2 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                  style={{ backgroundColor: "var(--btn-success-bg)" }}
                  onMouseEnter={(e) => !isCreating && (e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)")}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-success-bg)"}
                >
                  {isCreating ? "Creating..." : "Create Group"}
                </button>
                <button
                  onClick={() => setShowConfirmation(false)}
                  disabled={isCreating}
                  className="flex-1 px-4 py-2 bg-(--card-bg-secondary) hover:bg-(--border-secondary) text-(--text-primary-dark) font-medium rounded-lg transition-colors border border-(--border-secondary) disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

