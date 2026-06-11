/**
 * Saved Measurements Page
 *
 * Lists all saved measurement data that the current user has created.
 * Provides search functionality by device name, device ID, or measurement
 * name. Users can view detailed measurement data and navigate to the
 * corresponding device with pre-filled query parameters.
 *
 * Behaviour summary:
 * - Fetches all measurements when session is available
 * - Enriches measurement data with device names via parallel API calls
 * - Supports searching by device/measurement identifiers
 * - Navigates to device live data page with time range parameters
 */

"use client";


import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import { apiRoutes } from "@/lib/apiRoutes";

interface SavedMeasurement {
  id: string;
  name: string;
  description?: string;
  device_id: string;
  start_time: string;
  end_time: string;
  created_at: string;
  device?: {
    name: string;
    id: string;
  };
}

function formatDate(dateString: string): string {
  try {
    return new Date(dateString).toLocaleString();
  } catch {
    return dateString;
  }
}

function fromISOToParts(isoString: string): { date: string; time: string } {
  try {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");

    return {
      date: `${year}-${month}-${day}`,
      time: `${hours}:${minutes}:${seconds}`,
    };
  } catch {
    return { date: "", time: "" };
  }
}

export default function SavedMeasurementsPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();

  const [measurements, setMeasurements] = useState<SavedMeasurement[]>([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  /**
   * Redirect unauthenticated users to login
   *
   * Performed in an effect to avoid changing route during render phase.
   */
  useEffect(() => {
    if (!loading && !session) {
      router.replace("/auth/login");
    }
  }, [session, loading, router]);

  /**
   * Fetch and enrich measurements with device data
   *
   * Loads all saved measurements and fetches associated device names in
   * parallel. Creates a device map for O(1) enrichment of measurement objects.
   * Continues on individual device fetch errors to show partial data.
   */
  useEffect(() => {
    if (!session) return;

    async function fetchMeasurements() {
      setFetchLoading(true);
      setFetchError(null);
      try {
        const response = await fetch(apiRoutes.savedMeasurement.all, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        if (!response.ok) {
          setFetchError("Failed to load saved measurements");
          return;
        }

        const data = await response.json();
        const rawMeasurements: SavedMeasurement[] = data.data || [];

        // Fetch device names in parallel for all unique device IDs
        const uniqueDeviceIds = [...new Set(rawMeasurements.map((m) => m.device_id))];
        const deviceMap: Record<string, { name: string; id: string }> = {};

        await Promise.all(
            uniqueDeviceIds.map(async (deviceId) => {
              try {
                const deviceRes = await fetch(apiRoutes.device.getById(deviceId), {
                  credentials: "include",
                  headers: { "Content-Type": "application/json" },
                });
                if (deviceRes.ok) {
                  const deviceData = await deviceRes.json();
                  deviceMap[deviceId] = {
                    id: deviceData.data.id,
                    name: deviceData.data.name,
                  };
                }
              } catch {
                // Leave device name as undefined — will fall back to "Unknown Device"
              }
            })
        );

        const enriched = rawMeasurements.map((m) => ({
          ...m,
          device: deviceMap[m.device_id],
        }));

        setMeasurements(enriched);
      } catch (error) {
        console.error("Error fetching measurements:", error);
        setFetchError("An error occurred while loading measurements");
      } finally {
        setFetchLoading(false);
      }
    }

    fetchMeasurements();
  }, [session]);

  /**
   * Apply client-side search filtering
   *
   * Filters measurements by device name, device ID, or measurement name when
   * `searchQuery` is provided. Keeps the logic simple and synchronous so the
   * UI updates immediately as the user types. Memoized to avoid unnecessary
   * re-filtering on component renders.
   */
  const filteredMeasurements = useMemo(() => {
    if (!searchQuery.trim()) {
      return measurements;
    }

    const query = searchQuery.toLowerCase();
    return measurements.filter((measurement) => {
      const deviceName = measurement.device?.name?.toLowerCase() || "";
      const deviceId = measurement.device_id?.toLowerCase() || "";
      const measurementName = measurement.name?.toLowerCase() || "";

      return (
          deviceName.includes(query) ||
          deviceId.includes(query) ||
          measurementName.includes(query)
      );
    });
  }, [measurements, searchQuery]);

  /*
   * Navigate to device with measurement time range pre-filled
   *
   * Converts ISO timestamp strings into separate date and time strings, then
   * passes them as query parameters to the device page. Sets hideInfo flag to
   * minimize the info panel for focused data viewing.
   */
  const handleNavigateToDevice = (measurement: SavedMeasurement) => {
    const startParts = fromISOToParts(measurement.start_time);
    const endParts = fromISOToParts(measurement.end_time);

    const params = new URLSearchParams({
      queryStartDate: startParts.date,
      queryStartTime: startParts.time,
      queryEndDate: endParts.date,
      queryEndTime: endParts.time,
      hideInfo: "true",
    });

    router.push(`/devices/${measurement.device_id}?${params.toString()}`);
  };

  if (loading || fetchLoading) {
    return <LoadingSpinner />;
  }

  if (!session) {
    return null;
  }

  return (
      <div className="min-h-screen bg-(--page-bg) flex">
        <SideMenu onLogout={handleLogout} session={session} />

        <div className="flex-1 px-12">
          <div className="pt-8 pl-8">
            <h1 className="text-3xl font-semibold text-(--text-primary)">
              Saved Measurements
            </h1>
          </div>

          <div className="ml-8 mt-8 mr-8">
            {/* Search Bar */}
            <div className="mb-6">
              <input
                  type="text"
                  placeholder="Search by device name, device ID, or measurement name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-lg text-(--text-primary-dark) focus:outline-none focus:ring-2"
                  style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
              />
            </div>

            {/* Error State */}
            {fetchError && (
                <div className="mb-6 p-4 rounded-lg" style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning-text)" }}>
                  <p className="font-medium">{fetchError}</p>
                </div>
            )}

            {/* Measurements List */}
            {filteredMeasurements.length === 0 ? (
                <div className="text-center py-12">
                  <div className="bg-(--card-bg-primary) rounded-lg p-6 inline-block">
                    <p className="text-(--text-muted-dark) text-lg">
                      {measurements.length === 0
                          ? "No saved measurements yet"
                          : "No measurements match your search"}
                    </p>
                  </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {filteredMeasurements.map((measurement) => (
                      <div
                          key={measurement.id}
                          className="bg-(--card-bg-primary) rounded-lg p-5 border border-(--border-secondary) hover:border-(--focus-ring) transition-colors"
                      >
                        {/* Card header: name + device */}
                        <div className="mb-3">
                          <h3 className="text-[1.05rem] font-semibold text-(--text-primary) leading-tight">
                            {measurement.name}
                          </h3>
                          <p className="text-[0.9rem] text-(--text-muted-dark) mt-0.5">
                            {measurement.device?.name || "Unknown Device"}
                          </p>
                        </div>

                        {/* Card body: description left, meta + button right */}
                        <div className="flex items-start gap-4">
                          {/* Description — grows to fill available space */}
                          <div className="flex-1 min-w-0">
                            {measurement.description ? (
                                <p className="text-[0.9rem] text-(--text-muted-dark)">
                                  {measurement.description}
                                </p>
                            ) : (
                                <p className="text-[0.9rem] text-(--text-muted) italic">
                                  No description
                                </p>
                            )}
                          </div>

                          <div className="flex flex-col items-end gap-2 shrink-0 -mt-16">
                            <div className="text-right text-[0.8rem] text-(--text-muted-dark) space-y-1">
                              <div>
                                <p className="text-(--text-muted) font-medium">Time range</p>
                                <p>{formatDate(measurement.start_time)}</p>
                                <p>to {formatDate(measurement.end_time)}</p>
                              </div>
                              <div>
                                <p className="text-(--text-muted) font-medium">Created</p>
                                <p>{formatDate(measurement.created_at)}</p>
                              </div>
                            </div>

                            <button
                                onClick={() => handleNavigateToDevice(measurement)}
                                className="px-4 py-1.5 bg-(--btn-management-bg) hover:bg-(--btn-management-bg-hover) text-white text-[0.9rem] font-medium rounded-lg transition-colors whitespace-nowrap"
                            >
                              View Data
                            </button>
                          </div>
                        </div>
                      </div>
                  ))}
                </div>
            )}
          </div>
        </div>
      </div>
  );
}
