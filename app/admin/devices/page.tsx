/**
 * Device Management Page
 *
 * Admin-only page for managing all devices in the system.
 * Requires developer or admin role (canManageDevices permission).
 *
 * Features:
 * - Display all devices with associated sensors
 * - Expandable sensor details for each device
 * - Create new device button
 * - Delete device button (for users with delete permission)
 * - Show protocol type and sensor count for each device
 * - Display sensor units (measurement units like celsius, voltage, etc.)
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";
import { canManageDevices, canDeleteDevices } from "@/lib/auth";

/**
 * Sensor data type
 * Represents an individual sensor connected to a device
 */
interface Sensor {
  id: string;
  name: string;
  type: string;
  device_id: string;
  unit_id: number;
  description?: string;
}

/**
 * Device data type with sensors
 * Represents an IoT device with its configuration
 */
interface Device {
  id: string;
  name: string;
  protocol_id: string;
  token: string;
  sensors: Sensor[];
}

/**
 * Unit type for sensor measurements
 * Defines available measurement units like celsius, voltage, humidity, etc.
 */
interface Unit {
  id: number;
  name: string;
  symbol: string;
}

export default function DeviceManagementPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();

  // List of all devices fetched from the server
  const [devices, setDevices] = useState<Device[]>([]);

  // Available measurement units for sensors
  const [units, setUnits] = useState<Unit[]>([]);

  // Available communication protocols (MQTT, HTTP, etc.)
  const [protocols, setProtocols] = useState<Array<{id: string, name: string}>>([]);

  // Track which device rows are expanded to show sensors
  const [expandedDevices, setExpandedDevices] = useState<Set<string>>(new Set());

  // Loading state for the initial data fetch
  const [fetchLoading, setFetchLoading] = useState(true);

  // State for sensor edit modal
  const [editingSensorId, setEditingSensorId] = useState<string | null>(null);
  const [editingSensorDescription, setEditingSensorDescription] = useState("");
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [editingSensorLoading, setEditingSensorLoading] = useState(false);
  const [editingSensorError, setEditingSensorError] = useState<string | null>(null);
  const [editingSensorSuccess, setEditingSensorSuccess] = useState(false);

  /**
   * Load all devices, units, and protocols from the server
   * Only executes if the user has device management permissions
   */
  useEffect(() => {
    // If the user is not authorized to manage devices, clear the fetch
    // loading flag so the authorization redirect effect can run and send
    // the user back to the homepage. Returning early without clearing
    // `fetchLoading` would leave the page stuck on the spinner.
    if (!canManageDevices(session)) {
      setFetchLoading(false);
      return;
    }

    async function fetchData() {
      try {
        // Fetch all devices across all users
        const devicesResponse = await fetch(apiRoutes.device.all, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        // Fetch all available measurement units
        const unitsResponse = await fetch(apiRoutes.data.unitGet, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        // Fetch all available communication protocols
        const protocolsResponse = await fetch(apiRoutes.device.protocols, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        if (devicesResponse.ok) {
          const devicesData = await devicesResponse.json();
          setDevices(devicesData.data || []);
        }

        if (unitsResponse.ok) {
          const unitsData = await unitsResponse.json();
          setUnits(unitsData.units || []);
        }

        if (protocolsResponse.ok) {
          const protocolsData = await protocolsResponse.json();
          setProtocols(protocolsData.protocols || []);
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
   * Toggle the expanded/collapsed state of a device row
   * Shows/hides the sensors connected to that device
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
   * Get the display name and symbol for a unit ID
   * Handles missing units gracefully with a fallback
   */
  const getUnitDisplay = (unitId: number) => {
    const unit = units.find(u => u.id === unitId);
    return unit ? `${unit.name} (${unit.symbol})` : `Unit ID: ${unitId}`;
  };

  /**
    * Get the display name for a protocol ID
    * Used to convert protocol keys to human-readable names
    */
   const getProtocolName = (protocolKey: string) => {
     const protocol = protocols.find(p => p.id === protocolKey);
     return protocol ? protocol.name : protocolKey;
   };

   /**
    * Open sensor edit modal
    * Populates the form with current sensor description
    */
   const handleEditSensorClick = (sensor: Sensor, deviceId: string) => {
     setEditingSensorId(sensor.id);
     setEditingDeviceId(deviceId);
     setEditingSensorDescription(sensor.description || "");
     setEditingSensorError(null);
     setEditingSensorSuccess(false);
   };

   /**
    * Close sensor edit modal
    */
   const handleCloseSensorEditModal = () => {
     setEditingSensorId(null);
     setEditingDeviceId(null);
     setEditingSensorDescription("");
     setEditingSensorError(null);
     setEditingSensorSuccess(false);
   };

   /**
    * Save sensor description
    * Makes API call to update sensor description
    */
   const handleSaveSensorDescription = async () => {
     if (!editingSensorId || !editingDeviceId) return;

     setEditingSensorLoading(true);
     setEditingSensorError(null);
     setEditingSensorSuccess(false);

     try {
       const response = await fetch(apiRoutes.device.sensorUpdate(editingDeviceId), {
         method: "POST",
         credentials: "include",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
           sensor_id: editingSensorId,
           description: editingSensorDescription.trim(),
         }),
       });

       if (!response.ok) {
         const error = await response.json();
         setEditingSensorError(error.error || "Failed to update sensor description.");
         return;
       }

       // Update local state to reflect the change
       setDevices(prevDevices =>
         prevDevices.map(device =>
           device.id === editingDeviceId
             ? {
                 ...device,
                 sensors: device.sensors.map(sensor =>
                   sensor.id === editingSensorId
                     ? { ...sensor, description: editingSensorDescription.trim() }
                     : sensor
                 ),
               }
             : device
         )
       );

       setEditingSensorSuccess(true);
       setTimeout(() => {
         handleCloseSensorEditModal();
       }, 1500);
     } catch (error) {
       console.error("Error updating sensor description:", error);
       setEditingSensorError("An error occurred while updating the sensor description.");
     } finally {
       setEditingSensorLoading(false);
     }
   };

  /**
   * Authorization check and redirect
   * Redirects unauthorized users to the homepage
   */
  useEffect(() => {
    if (!loading && !fetchLoading && (!session || !canManageDevices(session))) {
      router.replace("/");
    }
  }, [session, loading, fetchLoading, router]);

  // Show loading spinner while fetching data
  if (loading || fetchLoading) {
    return <LoadingSpinner />;
  }

  // Don't render anything if not authorized - useEffect will handle redirect
  if (!session || !canManageDevices(session)) {
    return null;
  }

  return (
    <div className="min-h-screen bg-(--page-bg) flex">
      {/* Sidebar navigation */}
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        {/* Page title */}
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold text-(--text-primary)">
            Device Management
          </h1>
        </div>

        {/* Create device button */}
        <div className="mt-6 ml-8 mr-8">
          <div className="flex gap-4">
            <button
              onClick={() => router.push("/devices/create")}
              className="px-6 py-2 bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white font-medium rounded-lg transition-colors"
            >
              Create Device
            </button>
            <button
              onClick={() => router.push("/admin/devices/units")}
              className="px-6 py-2 bg-(--btn-management-bg) hover:bg-(--btn-management-bg-hover) text-white font-medium rounded-lg transition-colors"
            >
              Manage Units
            </button>
          </div>
        </div>

        {/* Devices list container */}
        <div className="mt-8 mb-4 ml-8 mr-8">
          <div className="bg-(--card-bg-primary) rounded-lg p-4">
            <h2 className="text-xl font-semibold text-(--text-primary-dark) mb-4">All Devices</h2>

            {/* Empty state or device list */}
            {devices.length === 0 ? (
              <p className="text-(--text-muted-dark)">No devices found.</p>
            ) : (
              <div className="space-y-3">
                {devices.map((device) => (
                  <div key={device.id} className="bg-(--card-bg-secondary) rounded-lg overflow-hidden">
                    {/* Device row with expand/collapse arrow and info */}
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-(--btn-secondary-bg-hover) transition-colors"
                      onClick={() => toggleDeviceExpansion(device.id)}
                    >
                      <div className="flex items-center gap-4">
                        {/* Chevron arrow that rotates when expanded */}
                        <div className={`transform transition-transform ${expandedDevices.has(device.id) ? 'rotate-90' : ''}`}>
                          <svg className="w-5 h-5 text-(--text-muted)" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </div>
                        {/* Device name and protocol */}
                        <div>
                          <h3 className="text-(--text-primary-dark) font-medium">{device.name}</h3>
                          <p className="text-(--text-muted) text-sm">Protocol: {getProtocolName(device.protocol_id)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        {/* Sensor count badge */}
                        <span className="text-(--text-muted) text-sm">
                          {device.sensors.length} sensor{device.sensors.length !== 1 ? 's' : ''}
                        </span>
                        {/* Delete button - only shown if user has delete permission */}
                        {canDeleteDevices(session) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              router.push(`/devices/delete/${device.id}`);
                            }}
                            className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Expandable sensors section - shown when device is expanded */}
                    {expandedDevices.has(device.id) && (
                           <div className="border-t border-(--border-secondary) bg-(--card-bg-tertiary)">
                          {device.sensors.length === 0 ? (
                           <div className="p-4 text-(--text-muted) text-sm">
                            No sensors connected to this device.
                          </div>
                         ) : (
                           <div className="p-4">
                             <h4 className="text-(--text-muted-dark) font-medium mb-3">Connected Sensors:</h4>
                             {/* List of sensors with their units */}
                             <div className="space-y-2">
                               {device.sensors.map((sensor) => (
                                 <div key={sensor.id} className="flex items-center justify-between bg-(--card-bg-secondary) rounded p-3">
                                   <div className="flex-1">
                                     <span className="text-(--text-primary-dark) font-medium">{sensor.name}</span>
                                     <span className="text-(--text-muted) text-sm ml-4">{getUnitDisplay(sensor.unit_id)}</span>
                                     {sensor.description && (
                                       <p className="text-(--text-muted) text-xs mt-1">{sensor.description}</p>
                                     )}
                                   </div>
                                   <button
                                     onClick={(e) => {
                                       e.stopPropagation();
                                       handleEditSensorClick(sensor, device.id);
                                     }}
                                     className="ml-4 px-3 py-1 bg-(--btn-management-bg) hover:bg-(--btn-management-bg-hover) text-white text-sm font-medium rounded transition-colors"
                                   >
                                     Edit
                                   </button>
                                 </div>
                               ))}
                             </div>
                           </div>
                         )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
           </div>
         </div>
       </div>

       {/* Sensor Edit Modal */}
       {editingSensorId && (
         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
           <div className="bg-(--card-bg-primary) rounded-lg p-6 border border-(--border-secondary) w-full max-w-md mx-4">
             <h3 className="text-lg font-semibold text-(--text-primary) mb-4">Edit Sensor Description</h3>

             {editingSensorSuccess ? (
               <div className="mb-4 p-3 rounded-lg" style={{ backgroundColor: "var(--btn-success-bg)", color: "white" }}>
                 <p className="font-medium">✓ Sensor description updated successfully!</p>
               </div>
             ) : (
               <>
                 <div className="mb-4">
                   <label className="text-(--text-muted) text-sm font-medium block mb-2">
                     Sensor Name
                   </label>
                   <div className="px-3 py-2 bg-(--card-bg-secondary) border border-(--border-secondary) rounded-md text-(--text-primary-dark)">
                     {devices
                       .find(d => d.id === editingDeviceId)
                       ?.sensors.find(s => s.id === editingSensorId)?.name || "Unknown Sensor"}
                   </div>
                 </div>

                 <div className="mb-4">
                   <label className="text-(--text-muted) text-sm font-medium block mb-2">
                     Description
                   </label>
                   <textarea
                     value={editingSensorDescription}
                     onChange={(e) => setEditingSensorDescription(e.target.value)}
                     placeholder="Enter sensor description (optional)"
                     className="w-full px-3 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) focus:outline-none focus:ring-2"
                     style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                     rows={4}
                   />
                 </div>

                 {editingSensorError && (
                   <div className="mb-4 p-3 rounded-lg" style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning-text)" }}>
                     <p className="text-sm font-medium">{editingSensorError}</p>
                   </div>
                 )}

                 <div className="flex gap-3">
                   <button
                     onClick={handleSaveSensorDescription}
                     disabled={editingSensorLoading}
                     className="flex-1 px-4 py-2 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                     style={{ backgroundColor: "var(--btn-success-bg)" }}
                     onMouseEnter={(e) => !editingSensorLoading && (e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)")}
                     onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-success-bg)"}
                   >
                     {editingSensorLoading ? "Saving…" : "Save"}
                   </button>
                   <button
                     onClick={handleCloseSensorEditModal}
                     disabled={editingSensorLoading}
                     className="flex-1 px-4 py-2 bg-(--card-bg-secondary) hover:bg-(--border-secondary) text-(--text-primary-dark) font-medium rounded-lg transition-colors border border-(--border-secondary) disabled:opacity-50"
                   >
                     Cancel
                   </button>
                 </div>
               </>
             )}
           </div>
         </div>
       )}
     </div>
   );
 }
