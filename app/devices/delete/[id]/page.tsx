/**
 * Confirm Delete Device Page
 *
 * Admin-only confirmation screen used to permanently delete a device.
 * The user must type the exact token "CONFIRM" to enable deletion and
 * the deletion is performed via an API DELETE request. Device name is
 * fetched to present context to the administrator before deletion.
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter, useParams } from "next/navigation";
import { useState, useEffect } from "react";
import { ApiRequestError, canDeleteDevices } from "@/lib/auth";
import { apiRoutes } from "@/lib/apiRoutes";

export default function ConfirmDeleteDevicePage() {
  const router = useRouter();
  const params = useParams();
  const deviceId = params.id as string;
  const { session, loading, handleLogout } = useSessionUser();
  const [deviceName, setDeviceName] = useState<string>("");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);

  /**
   * Fetch device name from API
   *
   * Loads the device's display name to help the admin confirm they're
   * deleting the correct entity. Runs when the deviceId and session are
   * present and requires delete permission.
   */
  useEffect(() => {
    if (!canDeleteDevices(session) || !deviceId) return;

     async function fetchDeviceName() {
       try {
         const response = await fetch(apiRoutes.device.getById(deviceId), {
           credentials: "include",
           headers: { "Content-Type": "application/json" },
         });
         if (response.ok) {
           const data = await response.json();
           setDeviceName(data.data.name);
         }
       } catch (error) {
         console.error("Error fetching device name:", error);
       } finally {
         setFetchLoading(false);
       }
     }

    fetchDeviceName();
  }, [session, deviceId]);

  /**
   * Redirect unauthorized users
   *
   * After the initial fetch completes we verify the user still has
   * permission; otherwise redirect to the homepage to avoid showing
   * delete UI to unauthorized users.
   */
  useEffect(() => {
    if (!loading && !fetchLoading && (!session || !canDeleteDevices(session))) {
      router.replace("/");
    }
  }, [session, loading, fetchLoading, router]);

  // Validation: CONFIRM must be provided
  const isFormValid = confirmText === "CONFIRM";

  /**
   * Handle delete device
   *
   * Sends a DELETE request to the API and handles errors. Uses the
   * `ApiRequestError` wrapper where appropriate and navigates back to
   * the delete list on success.
   */
  async function handleDeleteDevice(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    setDeleteLoading(true);

     try {
       const response = await fetch(apiRoutes.device.delete(deviceId), {
         method: "DELETE",
         credentials: "include",
         headers: { "Content-Type": "application/json" }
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
          data?.error || data?.message || "Failed to delete device"
        );
      }

      // Device deleted successfully
      router.push("/devices/delete");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete device");
    } finally {
      setDeleteLoading(false);
    }
  }

  // Handle cancel
  const handleCancel = () => {
    router.push("/devices/delete");
  };

  if (loading || fetchLoading) {
    return <LoadingSpinner />;
  }

  // Don't render anything if not authorized - useEffect will handle redirect
  if (!session || !canDeleteDevices(session)) {
    return null;
  }

  return (
    <div className="min-h-screen bg-(--page-bg) flex">
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold text-(--text-primary)">
            Confirm Delete Device
          </h1>
        </div>

        {/* Confirm delete form */}
        <div className="mt-8 mb-4 ml-8 mr-8">
          <div className="bg-(--card-bg-primary) rounded-lg p-4 max-w-xl">
            <div className="mb-6">
              <h2 className="text-xl font-semibold text-(--text-error) mb-4">
                Are you sure you want to delete this device?
              </h2>
              <p className="text-(--text-muted-dark) mb-2">
                Device: <strong>{deviceName}</strong>
              </p>
              <p className="text-(--text-muted-dark)">
                ID: <strong>{deviceId}</strong>
              </p>
              <p className="text-(--text-muted-dark) mt-4">
                This action cannot be undone. The device will be permanently deleted.
              </p>
            </div>

            {/* Deletion confirmation form */}
            <form onSubmit={handleDeleteDevice} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-(--text-secondary) mb-2">
                  Type CONFIRM to delete:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-lg text-(--text-primary-dark) placeholder-(--text-muted) focus:outline-none focus:border-(--input-border-focus)"
                  placeholder="Type CONFIRM"
                  required
                />
                <p className="text-xs text-(--text-muted) mt-1">
                  {confirmText.length > 0 && confirmText !== "CONFIRM" ? "Text must be exactly 'CONFIRM'" : ""}
                </p>
              </div>

              {error && (
                // Error message displayed in red box
                <div className="p-3 bg-(--btn-danger-bg-dark) border border-(--btn-danger-bg-hover-dark) rounded-lg text-(--text-error-dark) text-sm">
                  {error}
                </div>
              )}

              {/* Action buttons - delete disabled until all fields are valid */}
              <div className="flex gap-4 pt-4">
                <button
                  type="submit"
                  disabled={!isFormValid || deleteLoading}
                  className="px-6 py-2 bg-(--btn-danger-bg-dark) text-white rounded-lg hover:bg-(--btn-danger-bg-hover-dark) disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {deleteLoading ? "Deleting..." : "Delete Device"}
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-6 py-2 bg-(--btn-secondary-bg) text-(--btn-secondary-text) rounded-lg hover:bg-(--btn-secondary-bg-hover) transition-colors"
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
