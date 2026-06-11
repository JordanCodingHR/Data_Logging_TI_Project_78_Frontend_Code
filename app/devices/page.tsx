/**
 * All Devices Page
 *
 * Lists all devices available to the current user and provides basic
 * search, filtering and navigation actions. This module documents the
 * purpose of the page and the behaviour of the important hooks and
 * handlers so future contributors can quickly understand how data is
 * loaded and how UI interactions are implemented.
 *
 * Behaviour summary:
 * - Fetch device list and protocols when a session is available
 * - Support searching by device id or name
 * - Prepare a creator filter (dev/user) for future server-side support
 * - Allow expanding device rows to view details and sensors
 */

"use client";


import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";

interface Sensor {
  id: string;
  name: string;
  type: string;
  device_id: string;
  unit_id: number;
  description?: string;
}

interface Device {
  id: string;
  name: string;
  protocol_id: string;
  token?: string;
  sensors: Sensor[];
  creator_id?: string;
  description?: string;
}

export default function AllDevicesPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();
  const [devices, setDevices] = useState<Device[]>([]);
  const [filteredDevices, setFilteredDevices] = useState<Device[]>([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [creatorFilter, setCreatorFilter] = useState<"all" | "dev" | "user">("all");
  const [expandedDevices, setExpandedDevices] = useState<Set<string>>(new Set());
  const [favoritedDevices, setFavoritedDevices] = useState<Set<string>>(new Set());
  const [expandedSensors, setExpandedSensors] = useState<Set<string>>(new Set());
  const [protocols, setProtocols] = useState<Array<{id: string, name: string}>>([]);

  /**
   * Fetch devices and protocol names
   *
   * Runs when the user session becomes available. This effect:
   * - Loads the device list and updates `devices`
   * - Loads protocol metadata used for resolving friendly names
   * - Manages `fetchLoading` to show a spinner while requests are in-flight
   *
   * Errors are caught and logged; the UI will fall back to an empty list
   * if network requests fail.
   */
  useEffect(() => {
    if (!session) return;

    async function fetchData() {
      setFetchLoading(true);
      try {
        // Fetch devices
        const devicesResponse = await fetch(apiRoutes.device.all, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        if (devicesResponse.ok) {
          const devicesData = await devicesResponse.json();
          const devicesList = devicesData.data || [];
          setDevices(devicesList);

          // Fetch all protocols
          const protocolsResponse = await fetch(apiRoutes.device.protocols, {
            credentials: "include",
            headers: { "Content-Type": "application/json" },
          });

          if (protocolsResponse.ok) {
            const protocolsData = await protocolsResponse.json();
            setProtocols(protocolsData.protocols || []);
          } else {
            setProtocols([]);
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setFetchLoading(false);
      }
    }

    fetchData();
  }, [session]);

  /**
   * Apply client-side filtering for the devices list.
   *
   * This effect recalculates `filteredDevices` whenever the raw `devices`
   * list, the `searchQuery`, or the `creatorFilter` change. Current
   * implementation supports searching by id/name; creator-based
   * filtering is scaffolded for future server-side metadata.
   */
  useEffect(() => {
    let filtered = devices;

    // Filter by search query (ID or Name)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (device) =>
          device.id.toLowerCase().includes(query) ||
          device.name.toLowerCase().includes(query)
      );
    }

    // TODO: Filter by creator (dev/user) - requires additional metadata
    // For now, the creatorFilter is prepared but not implemented
    // if (creatorFilter !== "all") {
    //   filtered = filtered.filter(device => {
    //     // Check if device was created by developer or user
    //   });
    // }

    setFilteredDevices(filtered);
  }, [devices, searchQuery, creatorFilter]);

  /**
   * Toggle device expansion state
   *
   * Flips whether the given device's details are visible in the list by
   * updating `expandedDevices`. Uses a Set for O(1) membership checks and
   * to avoid duplicates.
   *
   * @param deviceId - ID of the device to toggle
   */
  const toggleDeviceExpansion = (deviceId: string) => {
    const newExpanded = new Set(expandedDevices);
    if (newExpanded.has(deviceId)) {
      newExpanded.delete(deviceId);
    } else {
      newExpanded.add(deviceId);
    }
    setExpandedDevices(newExpanded);
  };

  /**
   * Toggle device favorite status
   *
   * @param deviceId - ID of the device to favorite/unfavorite
   */
  const toggleFavorite = (deviceId: string) => {
    // TODO: Implement backend call to favorite/unfavorite device
    setFavoritedDevices((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(deviceId)) {
        newSet.delete(deviceId);
      } else {
        newSet.add(deviceId);
      }
      return newSet;
    });
  };

  /**
   * Toggle sensor description visibility
   *
   * @param deviceId - ID of the device
   * @param sensorId - ID of the sensor to toggle
   */
  const toggleSensorExpansion = (deviceId: string, sensorId: string) => {
    const key = `${deviceId}-${sensorId}`;
    setExpandedSensors((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  /**
   * Redirect unauthenticated users to the login page
   *
   * This effect waits until the session/loading state resolves to avoid
   * performing router changes during render. When the user is not
   * authenticated it replaces the current route with the login page.
   */
  useEffect(() => {
    if (!loading && !session) {
      router.replace("/auth/login");
    }
  }, [session, loading, router]);

  /**
   * Resolve protocol display name
   *
   * Attempts to find a friendly protocol name from the loaded `protocols`
   * metadata. If no match exists the raw protocol key is returned so the
   * UI always has a value to display.
   *
   * @param protocolKey - protocol id/key to resolve
   */
  const getProtocolName = (protocolKey: string) => {
    const protocol = protocols.find((p) => p.id === protocolKey);
    return protocol ? protocol.name : protocolKey;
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
            All Devices
          </h1>
        </div>

        {/* Search and Filter Section */}
        <div className="mt-8 ml-8 mr-8 mb-6">
          <div className="bg-(--card-bg-primary) rounded-lg p-6">
            <div className="space-y-4">
              {/* Search Input */}
              <div>
                <label className="block text-(--text-secondary-dark) text-sm font-medium mb-2">
                  Search by Device ID or Name
                </label>
                <input
                  type="text"
                  placeholder="Enter device ID or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) placeholder-(--text-muted) focus:outline-none focus:ring-2"
                  style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                />
              </div>

              {/* Filter Buttons */}
              <div>
                <label className="block text-(--text-secondary-dark) text-sm font-medium mb-2">
                  Filter by Creator
                </label>
                <div className="flex gap-2">
                   <button
                     onClick={() => setCreatorFilter("all")}
                     className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                       creatorFilter === "all"
                         ? "bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white"
                         : "bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text)"
                     }`}
                   >
                     All Devices
                   </button>
                   <button
                     onClick={() => setCreatorFilter("dev")}
                     className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                       creatorFilter === "dev"
                         ? "bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white"
                         : "bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text)"
                     }`}
                   >
                     Developer Created
                   </button>
                   <button
                     onClick={() => setCreatorFilter("user")}
                     className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                       creatorFilter === "user"
                         ? "bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white"
                         : "bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text)"
                     }`}
                   >
                     User Created
                   </button>
                 </div>
              </div>

              {/* Results Count */}
              <p className="text-(--text-muted-dark) text-sm">
                Found {filteredDevices.length} device{filteredDevices.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </div>

        {/* Devices List */}
        <div className="ml-8 mr-8 mb-8">
          <div className="bg-(--card-bg-primary) rounded-lg p-4">
            {filteredDevices.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-(--text-muted-dark) text-lg">
                  {devices.length === 0
                    ? "No devices available"
                    : "No devices match your search"}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredDevices.map((device) => (
                  <div
                    key={device.id}
                    className="bg-(--card-bg-secondary) rounded-lg overflow-hidden"
                  >
                    {/* Device Header */}
                    <div
                      className="flex items-center gap-4 p-4 cursor-pointer hover:bg-(--btn-secondary-bg-hover) transition-colors"
                      onClick={() => toggleDeviceExpansion(device.id)}
                    >
                      <div className="flex items-center gap-4 flex-1">
                        <div
                          className={`transform transition-transform ${
                            expandedDevices.has(device.id) ? "rotate-90" : ""
                          }`}
                        >
                          <svg
                            className="w-5 h-5 text-(--text-muted)"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M9 5l7 7-7 7"
                            />
                          </svg>
                        </div>
                        <div>
                          <h3 className="text-(--text-primary-dark) font-medium">
                            {device.name}
                          </h3>
                          <p className="text-(--text-muted) text-sm">
                            {device.description || `ID: ${device.id}`}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(device.id);
                        }}
                        className="p-2 hover:bg-(--btn-secondary-bg-hover) rounded-lg transition-colors"
                      >
                        <svg
                          className="w-6 h-6"
                          fill={favoritedDevices.has(device.id) ? "currentColor" : "none"}
                          stroke="currentColor"
                          style={{ color: favoritedDevices.has(device.id) ? "var(--star-filled)" : "var(--star-empty)" }}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                          />
                        </svg>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/devices/${device.id}`);
                        }}
                        className="px-4 py-2 bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white font-medium rounded-lg transition-colors"
                      >
                        View Details
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/devices/${device.id}/live`);
                        }}
                        className="px-4 py-2 bg-(--btn-management-bg) hover:bg-(--btn-management-bg-hover) text-white font-medium rounded-lg transition-colors"
                      >
                        View Live
                      </button>
                    </div>

                    {/* Device Details (Expandable) */}
                    {expandedDevices.has(device.id) && (
                      <div className="border-t border-(--border-secondary) bg-(--card-bg-tertiary) p-4">
                        <div className="space-y-3">
                          <div>
                            <p className="text-(--text-muted) text-sm font-medium">
                              ID:
                            </p>
                            <p className="text-(--text-primary-dark)">
                              {device.id}
                            </p>
                          </div>
                          <div>
                            <p className="text-(--text-muted) text-sm font-medium">
                              Protocol:
                            </p>
                            <p className="text-(--text-primary-dark)">
                              {getProtocolName(device.protocol_id)}
                            </p>
                          </div>
                          {device.sensors && device.sensors.length > 0 && (
                            <div>
                              <p className="text-(--text-muted) text-sm font-medium mb-2">
                                Sensors ({device.sensors.length}):
                              </p>
                              <div className="space-y-2">
                                {device.sensors.map((sensor) => {
                                  const sensorKey = `${device.id}-${sensor.id}`;
                                  const isExpanded = expandedSensors.has(sensorKey);
                                  return (
                                    <div
                                      key={sensor.id}
                                      className="bg-(--card-bg-secondary) rounded overflow-hidden"
                                    >
                                      {/* Sensor Header - Clickable */}
                                      <div
                                        onClick={() => toggleSensorExpansion(device.id, sensor.id)}
                                        className="flex items-center gap-3 p-3 cursor-pointer hover:bg-(--card-bg-tertiary) transition-colors"
                                      >
                                        {sensor.description && (
                                          <div
                                            className={`transform transition-transform ${
                                              isExpanded ? "rotate-90" : ""
                                            }`}
                                          >
                                            <svg
                                              className="w-4 h-4 text-(--text-muted)"
                                              fill="none"
                                              stroke="currentColor"
                                              viewBox="0 0 24 24"
                                            >
                                              <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M9 5l7 7-7 7"
                                              />
                                            </svg>
                                          </div>
                                        )}
                                        {!sensor.description && (
                                          <div className="w-4 h-4" />
                                        )}
                                        <span className="text-(--text-primary-dark) font-medium">
                                          {sensor.name}
                                        </span>
                                        <span className="text-(--text-muted) text-xs ml-auto">
                                          {sensor.type}
                                        </span>
                                      </div>

                                      {/* Sensor Description - Expandable */}
                                      {isExpanded && sensor.description && (
                                        <div className="border-t border-(--border-secondary) px-3 py-3 bg-(--card-bg-tertiary) text-(--text-primary-dark) text-sm">
                                          <p className="text-(--text-muted) text-xs font-medium mb-1">
                                            Description:
                                          </p>
                                          <p className="whitespace-pre-wrap break-words">
                                            {sensor.description}
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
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
