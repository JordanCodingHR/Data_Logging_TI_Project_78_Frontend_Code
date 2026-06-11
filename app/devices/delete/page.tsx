/**
 * Delete Device Page
 *
 * Admin-only page that lists devices with a link to a confirmation
 * screen for deletion. Loads a simplified device list and delegates
 * the actual deletion to the confirm route.
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";
import { canDeleteDevices } from "@/lib/auth";

interface Device {
  id: string;
  name: string;
  protocol_id: string;
}

interface ApiDevice {
  id: string;
  name: string;
  protocol_id: string;
  description?: string;
  sensors: unknown[];
}

export default function DeleteDevicePage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();
  const [devices, setDevices] = useState<Device[]>([]);
  const [fetchLoading, setFetchLoading] = useState(false);

  /**
   * Fetch all devices
   *
   * Loads a compact device list used by administrators to select a
   * device for deletion. Only runs for users with deletion permissions.
   */
  useEffect(() => {
    if (!canDeleteDevices(session)) return;

     async function fetchDevices() {
       setFetchLoading(true);
       try {
         const response = await fetch(apiRoutes.device.all, {
           credentials: "include",
           headers: { "Content-Type": "application/json" },
         });
         if (response.ok) {
           const data = await response.json();
           const devicesData = data.data || [];
           // Filter out sensors and only keep id, name, protocol
           const filteredDevices = devicesData.map((device: ApiDevice) => ({
             id: device.id,
             name: device.name,
             protocol_id: device.protocol_id,
           }));
           setDevices(filteredDevices);
         } else {
           console.error("Failed to fetch devices");
         }
       } catch (error) {
         console.error("Error fetching devices:", error);
       } finally {
         setFetchLoading(false);
       }
     }

    fetchDevices();
  }, [session]);

  /**
   * Navigate to delete confirmation
   *
   * Sends the admin to the per-device confirmation route where the
   * deletion is performed after typing the required confirmation text.
   */
  const handleDeleteClick = (deviceId: string) => {
    router.push(`/devices/delete/${deviceId}`);
  };

  /**
   * Redirect unauthorized users
   *
   * Performs the redirect inside an effect to ensure it runs after
   * authentication state resolves. Non-admin users are sent to the
   * homepage.
   */
  useEffect(() => {
    if (!loading && (!session || !canDeleteDevices(session))) {
      router.replace("/");
    }
  }, [session, loading, router]);

  if (loading) {
    return <LoadingSpinner />;
  }

  // Don't render anything if not authorized - useEffect will handle redirect
  if (!session || !canDeleteDevices(session)) {
    return null;
  }

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: "var(--page-bg)" }}>
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold" style={{ color: "var(--text-primary)" }}>
            Delete Device
          </h1>
        </div>

        {/* Devices list */}
        <div className="mt-8 mb-4 ml-8 mr-8">
          <div className="rounded-lg p-4" style={{ backgroundColor: "var(--card-bg-primary)" }}>
            <h2 className="text-xl font-semibold mb-4" style={{ color: "var(--text-primary-dark)" }}>All Devices</h2>

            {fetchLoading ? (
              <LoadingSpinner />
            ) : devices.length === 0 ? (
              <p style={{ color: "var(--text-muted-dark)" }}>No devices found.</p>
            ) : (
              <div className="space-y-2">
                {devices.map((device) => (
                  <div key={device.id} className="flex items-center justify-between rounded-md p-3" style={{ backgroundColor: "var(--card-bg-secondary)" }}>
                    <div>
                      <p className="font-medium" style={{ color: "var(--text-primary-dark)" }}>{device.name}</p>
                      <p className="text-sm" style={{ color: "var(--text-muted-dark)" }}>Protocol: {device.protocol_id}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteClick(device.id)}
                      className="text-white font-medium py-1 px-3 rounded-md transition-colors"
                      style={{ backgroundColor: "var(--btn-danger-bg)" }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--btn-danger-bg-hover)"}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-danger-bg)"}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
