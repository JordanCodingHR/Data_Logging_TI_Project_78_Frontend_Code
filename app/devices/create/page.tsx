/**
 * Create Device Page
 *
 * Page for creating new devices. Only users with device management
 * permissions should access this route. The page loads available
 * protocols, presents a form with name/description/protocol and uses a
 * double-confirm flow before submission. Token returned from the API is
 * shown on a separate success page.
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { apiRoutes } from "@/lib/apiRoutes";
import { canManageDevices } from "@/lib/auth";

export default function CreateDevicePage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();
  const [protocols, setProtocols] = useState<string[] | Array<{id: string, name: string}>>([]);
  const [deviceName, setDeviceName] = useState("");
  const [deviceDescription, setDeviceDescription] = useState("");
  const [selectedProtocol, setSelectedProtocol] = useState("");
  const [fetchLoading, setFetchLoading] = useState(true);
  const [protocolsError, setProtocolsError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);

  // Helper functions to handle protocol objects or strings
  const getProtocolKey = (protocol: string | {id: string, name: string}) => {
    return typeof protocol === 'string' ? protocol : protocol.id;
  };

  const getProtocolDisplay = (protocol: string | {id: string, name: string}) => {
    return typeof protocol === 'string' ? protocol : protocol.name;
  };

  const getProtocolValue = (protocol: string | {id: string, name: string}) => {
    return typeof protocol === 'string' ? protocol : protocol.id;
  };

  // Get the display name for the currently selected protocol
  const getSelectedProtocolDisplay = () => {
    const selected = protocols.find(p => getProtocolValue(p) === selectedProtocol);
    return selected ? getProtocolDisplay(selected) : selectedProtocol;
  };

  /**
   * Fetch available protocols
   *
   * Loads protocol metadata required to populate the Protocol selector.
   * Handles empty or missing protocol lists and surfaces a user-facing
   * message via `protocolsError`.
   */
  useEffect(() => {
    if (!canManageDevices(session)) return;

     async function fetchProtocols() {
       setFetchLoading(true);
       setProtocolsError(null);
       try {
         const response = await fetch(apiRoutes.device.protocols, {
           credentials: "include",
           headers: { "Content-Type": "application/json" },
         });
         if (response.ok) {
           const data = await response.json();

           // Check if protocols exists and is an array with items
           if (!data.protocols || !Array.isArray(data.protocols) || data.protocols.length === 0) {
             setProtocolsError("No protocols available. Please contact your administrator.");
             setProtocols([]);
             return;
           }

           setProtocols(data.protocols);
           setSelectedProtocol(getProtocolValue(data.protocols[0]));
         } else {
           setProtocolsError("Failed to fetch protocols. Please try again.");
           setProtocols([]);
         }
       } catch (error) {
         console.error("Error fetching protocols:", error);
         setProtocolsError("Error fetching protocols. Please try again.");
         setProtocols([]);
       } finally {
         setFetchLoading(false);
       }
     }

    fetchProtocols();
  }, [session]);

  /**
   * Handle device creation
   *
   * Validates inputs then POSTs the device to the server. On success the
   * router navigates to the success page including the token in the URL.
   */
  const handleCreateDevice = async () => {
    if (!deviceName.trim() || !selectedProtocol) {
      alert("Please fill in all fields");
      return;
    }

     setFetchLoading(true);
     try {
       const response = await fetch(apiRoutes.device.create, {
         method: "POST",
         credentials: "include",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
           name: deviceName.trim(),
           description: deviceDescription.trim(),
           protocol: selectedProtocol,
         }),
       });

       if (response.ok) {
         const data = await response.json();
         const deviceId = data.id;
         const token = data.token;
         // Redirect to success page with token
         router.push(`/devices/create/success?id=${deviceId}&token=${encodeURIComponent(token)}`);
       } else {
         const errorData = await response.json();
         alert(`Failed to create device: ${errorData.error || "Unknown error"}`);
       }
     } catch (error) {
       console.error("Error creating device:", error);
       alert("Failed to create device. Please try again.");
     } finally {
       setFetchLoading(false);
       setShowConfirm(false);
     }
  };

  // Handle initial create button click (shows confirmation panel)
  const handleCreateClick = () => {
    if (!deviceName.trim() || !selectedProtocol) {
      alert("Please fill in all fields");
      return;
    }
    setShowConfirm(true);
  };

  /**
   * Redirect if user is not authorized
   *
   * Performs navigation in an effect to avoid changing location during
   * render. Users without management permissions are sent to the
   * homepage.
   */
  useEffect(() => {
    if (!loading && (!session || !canManageDevices(session))) {
      router.replace("/");
    }
  }, [session, loading, router]);

  /**
   * Auto-resize description textarea
   *
   * Adjusts the textarea height to fit content up to a maximum height to
   * improve UX while typing long descriptions.
   */
  useEffect(() => {
    if (descriptionRef.current) {
      const handleInput = () => {
        descriptionRef.current!.style.height = "auto";
        const scrollHeight = descriptionRef.current!.scrollHeight;
        const maxHeight = 160; // max-h-40 = 10rem = 160px (approximately 10 lines)
        descriptionRef.current!.style.height = `${Math.min(scrollHeight, maxHeight)}px`;
      };

      handleInput(); // Initial resize
      descriptionRef.current.addEventListener("input", handleInput);

      return () => {
        if (descriptionRef.current) {
          descriptionRef.current.removeEventListener("input", handleInput);
        }
      };
    }
  }, [deviceDescription]);

  if (loading) {
    return <LoadingSpinner />;
  }

  // Don't render anything if not authorized - useEffect will handle redirect
  if (!session || !canManageDevices(session)) {
    return null;
  }

  return (
    <div className="min-h-screen bg-(--page-bg) flex">
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold text-(--text-primary)">
            Create Device
          </h1>
        </div>

        {/* Create device form */}
        <div className="mt-8 mb-4 ml-8 mr-8">
          <div className="bg-(--card-bg-primary) rounded-lg p-4 max-w-4xl">
            <h2 className="text-xl font-semibold text-(--text-primary-dark) mb-4">New Device</h2>

            {!showConfirm ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-(--text-secondary-dark) text-sm font-medium mb-2">
                    Device Name
                  </label>
                  <input
                    type="text"
                    value={deviceName}
                    onChange={(e) => setDeviceName(e.target.value)}
                    className="w-full px-3 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) focus:outline-none focus:ring-2"
                    style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                    placeholder="Enter device name"
                  />
                </div>

                <div>
                  <label className="block text-(--text-secondary-dark) text-sm font-medium mb-2">
                    Device Description
                  </label>
                  <textarea
                    ref={descriptionRef}
                    value={deviceDescription}
                    onChange={(e) => setDeviceDescription(e.target.value)}
                    className="w-full px-3 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) focus:outline-none focus:ring-2 resize-none max-h-40 overflow-y-auto"
                    style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                    placeholder="Enter device description"
                    rows={1}
                  />
                </div>

                <div>
                  <label className="block text-(--text-secondary-dark) text-sm font-medium mb-2">
                    Protocol
                  </label>
                  <select
                    value={selectedProtocol}
                    onChange={(e) => setSelectedProtocol(e.target.value)}
                    className="w-full px-3 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) focus:outline-none focus:ring-2"
                    style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                    disabled={!protocols || protocols.length === 0}
                  >
                    {!protocols || protocols.length === 0 ? (
                      <option value="">No protocols available</option>
                    ) : (
                      protocols.map((protocol) => (
                        <option key={getProtocolKey(protocol)} value={getProtocolValue(protocol)}>
                          {getProtocolDisplay(protocol)}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {protocolsError && (
                  <div className="text-sm mt-2" style={{ color: "var(--text-error)" }}>
                    {protocolsError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCreateClick}
                  disabled={protocols.length === 0}
                  className="w-full bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white font-medium py-2 px-4 rounded-md transition-colors disabled:opacity-50"
                >
                  Create Device
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-(--btn-danger-bg-dark) border border-(--btn-danger-bg-hover-dark) rounded-md p-4">
                  <h3 className="text-(--text-error-dark) font-medium mb-2">Confirm Device Creation</h3>
                  <p className="text-(--text-error-dark) text-sm">
                    Are you sure you want to create a device with the following details?
                  </p>
                  <div className="mt-2 text-sm text-(--text-error-dark)">
                    <p><strong>Name:</strong> {deviceName}</p>
                    <p><strong>Description:</strong> {deviceDescription}</p>
                    <p><strong>Protocol:</strong> {getSelectedProtocolDisplay()}</p>
                  </div>
                </div>

                <div className="flex space-x-3">
                  <button
                    type="button"
                    onClick={() => setShowConfirm(false)}
                    className="flex-1 bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text) font-medium py-2 px-4 rounded-md transition-colors"
                    disabled={fetchLoading}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateDevice}
                    className="flex-1 bg-(--btn-danger-bg-dark) hover:bg-(--btn-danger-bg-hover-dark) text-white font-medium py-2 px-4 rounded-md transition-colors"
                    disabled={fetchLoading}
                  >
                    {fetchLoading ? "Creating..." : "Confirm Creation"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
