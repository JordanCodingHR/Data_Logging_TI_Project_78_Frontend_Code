/**
 * Group Detail Page
 *
 * Shows a single group's metadata and the devices associated with it.
 * Supports an edit mode for the group's owner where devices can be
 * added/removed. The page documents important handlers and effects so
 * that maintainers can quickly understand data flow and permissions.
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter, useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";

interface Sensor {
    id: string;
    name: string;
    type: string;
    device_id: string;
    unit_id: number;
}

interface Device {
    id: string;
    name: string;
    protocol_id?: string;
    protocol?: { name: string };
    sensors?: Sensor[];
    description?: string;
}

interface Group {
    id: string;
    name: string;
    description?: string;
    creator_id: string;
    created_at: string;
    device?: Device[];
}

export default function GroupDetailPage() {
    const router = useRouter();
    const params = useParams();
    const groupId = params?.id as string;

    const { session, loading, handleLogout } = useSessionUser();
    const [group, setGroup] = useState<Group | null>(null);
    const [fetchLoading, setFetchLoading] = useState(true);
    const [editMode, setEditMode] = useState(false);
    const [addDeviceId, setAddDeviceId] = useState("");
    const [addError, setAddError] = useState<string | null>(null);
    const [addSuccess, setAddSuccess] = useState<string | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
    const [actionError, setActionError] = useState<string | null>(null);
    const [expandedDevices, setExpandedDevices] = useState<Set<string>>(new Set());
    const [favoritedDevices, setFavoritedDevices] = useState<Set<string>>(new Set());
    const [toast, setToast] = useState<string | null>(null);
    const [protocols, setProtocols] = useState<Array<{id: string, name: string}>>([]);

    useEffect(() => {
        if (!session) return;
        async function fetchData() {
            setFetchLoading(true);
            try {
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
            }catch (error) {
                console.error("Error fetching data:", error);
            } finally {
                setFetchLoading(false);
            }
        }
        fetchData();
     }, [session]);




    /**
     * Resolve protocol display name
     *
     * Attempts to find a friendly protocol name from the loaded `protocols`
     * metadata. If no match exists the raw protocol key is returned so the
     * UI always has a value to display.
     *
     * @param protocolKey - protocol id/key to resolve
     */
    const getProtocolName = (protocolKey: string | undefined) => {
        const protocol = protocols.find((p) => p.id === protocolKey);
        return protocol ? protocol.name : protocolKey;
    };

    /**
     * Toggle expansion of a device row
     *
     * Shows or hides the device details panel for the given device id.
     */
    const toggleDeviceExpansion = (deviceId: string) => {
        setExpandedDevices((prev) => {
            const next = new Set(prev);
            next.has(deviceId) ? next.delete(deviceId) : next.add(deviceId);
            return next;
        });
    };

    /**
     * Toggle device favorite status (client-side)
     *
     * Updates local `favoritedDevices` set. Backend persistence can be
     * implemented later if required.
     */
    const toggleFavorite = (deviceId: string) => {
        setFavoritedDevices((prev) => {
            const next = new Set(prev);
            next.has(deviceId) ? next.delete(deviceId) : next.add(deviceId);
            return next;
        });
    };

    /**
     * Show a transient toast message
     *
     * Displays a short message in the bottom-right corner for 3
     * seconds to provide lightweight feedback for user actions.
     */
    const showToast = (message: string) => {
        setToast(message);
        setTimeout(() => setToast(null), 3000);
    };

    /**
     * Redirect unauthenticated users to login
     */
    useEffect(() => {
        if (!loading && !session) {
            router.replace("/auth/login");
        }
    }, [session, loading, router]);

    /**
     * Fetch group metadata and devices
     *
     * Loads the full group object including the connected devices. Error
     * states are logged and the UI shows an empty/fallback state when
     * loading fails.
     */
    useEffect(() => {
        if (!session || !groupId) return;

        const fetchGroup = async () => {
            setFetchLoading(true);
            try {
                const res = await fetch(apiRoutes.group.byId(groupId), {
                    credentials: "include",
                    headers: { "Content-Type": "application/json" },
                });
                if (!res.ok) throw new Error(`Failed to fetch group (${res.status})`);
                const payload = await res.json();
                setGroup(payload.data);
            } catch (err) {
                console.error("Error fetching group:", err);
                setGroup(null);
            } finally {
                setFetchLoading(false);
            }
        };

        fetchGroup();
    }, [session, groupId]);

    const isOwner = session && group && session.id === group.creator_id;

    /**
     * Add a device to the group
     *
     * Posts the device id to the group add endpoint and refreshes the
     * group's device list on success. Shows inline errors when the
     * request fails.
     */
    const handleAddDevice = async () => {
        if (!addDeviceId.trim()) {
            setAddError("Please enter a device ID.");
            return;
        }
        setAddError(null);
        setAddSuccess(null);
        setIsAdding(true);
        try {
            const res = await fetch(apiRoutes.group.addDevice, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ device_id: addDeviceId.trim(), group_id: groupId }),
            });
            const data = await res.json();
            if (!res.ok) {
                setAddError(data.error || "Failed to add device.");
                return;
            }
            setAddSuccess("Device added successfully.");
            setAddDeviceId("");
            // Re-fetch group to refresh device list
            const updated = await fetch(apiRoutes.group.byId(groupId), {
                credentials: "include",
                headers: { "Content-Type": "application/json" },
            });
            const updatedData = await updated.json();
            setGroup(updatedData.data);
        } catch (err) {
            setAddError("An error occurred while adding the device.");
        } finally {
            setIsAdding(false);
        }
    };

    /**
     * Remove a device from the group
     *
     * Calls the group remove endpoint then updates local state to
     * remove the device from the displayed list. Provides user
     * feedback via `showToast` on success.
     */
    const handleRemoveDevice = async (deviceId: string) => {
        setActionError(null);
        setRemovingIds((prev) => new Set(prev).add(deviceId));
        try {
            const res = await fetch(apiRoutes.group.removeDevice, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ device_id: deviceId, group_id: groupId }),
            });
            const data = await res.json();
            if (!res.ok) {
                setActionError(data.error || "Failed to remove device.");
                return;
            }
            setGroup((prev) =>
                prev
                    ? { ...prev, device: prev.device?.filter((d) => d.id !== deviceId) }
                    : prev
            );
            showToast("Device removed from group.");
        } catch (err) {
            setActionError("An error occurred while removing the device.");
        } finally {
            setRemovingIds((prev) => {
                const next = new Set(prev);
                next.delete(deviceId);
                return next;
            });
        }
    };

    if (loading || fetchLoading) return <LoadingSpinner />;
    if (!session) return null;

    return (
        <div className="min-h-screen bg-[var(--page-bg)] flex">
            <SideMenu onLogout={handleLogout} session={session} />

            <div className="flex-1 px-12">
                {/* Header */}
                <div className="pt-8 pl-8 flex items-center justify-between mr-8">
                    <div>
                        <button
                            onClick={() => router.back()}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-sm mb-2 flex items-center gap-1 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                            Back to Groups
                        </button>
                        <h1 className="text-3xl font-semibold text-[var(--text-primary)]">
                            {group ? group.name : "Group Not Found"}
                        </h1>
                        {group?.description && (
                            <p className="text-[var(--text-muted)] mt-1">{group.description}</p>
                        )}
                    </div>

                    {isOwner && (
                        <button
                            onClick={() => {
                                setEditMode((prev) => !prev);
                                setAddError(null);
                                setAddSuccess(null);
                                setActionError(null);
                            }}
                            className={`px-5 py-2 font-medium rounded-lg transition-colors ${
                                editMode
                                            ? "bg-[var(--card-bg-secondary)] border border-[var(--border-secondary)] text-[var(--text-primary-dark)] hover:bg-[var(--border-secondary)]"
                                    : "text-white"
                            }`}
                            style={!editMode ? { backgroundColor: "var(--btn-success-bg)" } : {}}
                            onMouseEnter={(e) => {
                                if (!editMode) e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)";
                            }}
                            onMouseLeave={(e) => {
                                if (!editMode) e.currentTarget.style.backgroundColor = "var(--btn-success-bg)";
                            }}
                        >
                            {editMode ? "Done Editing" : "Edit Group"}
                        </button>
                    )}
                </div>

                {/* Group Meta */}
                {group && (
                        <div className="mt-4 ml-8 mr-8">
                        <div className="bg-[var(--card-bg-primary)] rounded-lg px-6 py-4 border border-[var(--border-secondary)] flex gap-8 text-sm">
                            <div>
                                <span className="text-[var(--text-muted)] font-medium">ID: </span>
                                <span className="text-[var(--text-primary-dark)] font-mono">{group.id}</span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] font-medium">Created: </span>
                                <span className="text-[var(--text-primary-dark)]">
                  {new Date(group.created_at).toLocaleString()}
                </span>
                            </div>
                            <div>
                                <span className="text-[var(--text-muted)] font-medium">Devices: </span>
                                <span className="text-[var(--text-primary-dark)]">{group.device?.length ?? 0}</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Add Device Panel (edit mode only) */}
                {editMode && (
                    <div className="mt-6 ml-8 mr-8">
                        <div className="bg-[var(--card-bg-primary)] rounded-lg p-6 border border-[var(--border-secondary)]">
                            <h2 className="text-[var(--text-primary)] font-semibold mb-4">Add Device to Group</h2>
                            <div className="flex gap-3 items-start">
                                <div className="flex-1">
                                    <input
                                        type="text"
                                        value={addDeviceId}
                                        onChange={(e) => {
                                            setAddDeviceId(e.target.value);
                                            setAddError(null);
                                            setAddSuccess(null);
                                        }}
                                        placeholder="Enter device ID..."
                                        disabled={isAdding}
                                        className="w-full px-4 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2 disabled:opacity-50"
                                        style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                                        onKeyDown={(e) => e.key === "Enter" && handleAddDevice()}
                                    />
                                    {addError && (
                                        <p className="mt-2 text-sm font-medium" style={{ color: "var(--warning-text)" }}>
                                            {addError}
                                        </p>
                                    )}
                                    {addSuccess && (
                                        <p className="mt-2 text-sm font-medium" style={{ color: "var(--btn-success-bg)" }}>
                                            ✓ {addSuccess}
                                        </p>
                                    )}
                                </div>
                                <button
                                    onClick={handleAddDevice}
                                    disabled={isAdding}
                                    className="px-5 py-2 text-white font-medium rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                                    style={{ backgroundColor: "var(--btn-success-bg)" }}
                                    onMouseEnter={(e) => !isAdding && (e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)")}
                                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "var(--btn-success-bg)")}
                                >
                                    {isAdding ? "Adding..." : "Add Device"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Action Error */}
                {actionError && (
                    <div className="mt-4 ml-8 mr-8 p-3 rounded-lg" style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning-text)" }}>
                        <p className="text-sm font-medium">{actionError}</p>
                    </div>
                )}

                {/* Devices List */}
                <div className="mt-6 ml-8 mr-8 mb-8">
                    <h2 className="text-[var(--text-primary)] font-semibold mb-3">
                        Connected Devices
                    </h2>
                    <div className="bg-[var(--card-bg-primary)] rounded-lg p-4">
                        {!group || !group.device || group.device.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-[var(--text-muted-dark)] text-lg">No devices connected to this group</p>
                                {editMode && (
                                    <p className="text-[var(--text-muted)] text-sm mt-2">Use the form above to add a device by ID</p>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {group.device.map((device) => (
                                    <div
                                        key={device.id}
                                        className="bg-[var(--card-bg-secondary)] rounded-lg overflow-hidden"
                                    >
                                        {/* Device Header Row */}
                                        <div
                                            className="flex items-center gap-4 p-4 cursor-pointer hover:bg-[var(--btn-secondary-bg-hover)] transition-colors"
                                            onClick={() => toggleDeviceExpansion(device.id)}
                                        >
                                            <div className="flex items-center gap-4 flex-1">
                                                {/* Chevron */}
                                                <div className={`transform transition-transform ${expandedDevices.has(device.id) ? "rotate-90" : ""}`}>
                                                    <svg className="w-5 h-5 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                    </svg>
                                                </div>
                                                <div>
                                                    <h3 className="text-[var(--text-primary-dark)] font-medium">{device.name}</h3>
                                                    <p className="text-[var(--text-muted)] text-sm">
                                                        {device.description || `ID: ${device.id}`}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Favorite */}
                                            <button
                                                onClick={(e) => { e.stopPropagation(); toggleFavorite(device.id); }}
                                                className="p-2 hover:bg-[var(--btn-secondary-bg-hover)] rounded-lg transition-colors"
                                            >
                                                <svg
                                                    className="w-6 h-6"
                                                    fill={favoritedDevices.has(device.id) ? "currentColor" : "none"}
                                                    stroke="currentColor"
                                                    style={{ color: favoritedDevices.has(device.id) ? "var(--star-filled)" : "var(--star-empty)" }}
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                                          d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                                                    />
                                                </svg>
                                            </button>

                                            {/* Action Buttons */}
                                            <button
                                                onClick={(e) => { e.stopPropagation(); router.push(`/devices/${device.id}`); }}
                                                className="px-4 py-2 bg-[var(--btn-success-bg)] hover:bg-[var(--btn-success-bg-hover)] text-white font-medium rounded-lg transition-colors"
                                            >
                                                View Details
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); router.push(`/devices/${device.id}/live`); }}
                                                className="px-4 py-2 bg-[var(--btn-management-bg)] hover:bg-[var(--btn-management-bg-hover)] text-white font-medium rounded-lg transition-colors"
                                            >
                                                View Live
                                            </button>
                                            {editMode && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleRemoveDevice(device.id); }}
                                                    disabled={removingIds.has(device.id)}
                                                    className="px-4 py-2 font-medium rounded-lg transition-colors text-white disabled:opacity-50"
                                                    style={{ backgroundColor: "var(--btn-danger-bg, #ef4444)" }}
                                                    onMouseEnter={(e) =>
                                                        !removingIds.has(device.id) &&
                                                        (e.currentTarget.style.backgroundColor = "var(--btn-danger-bg-hover, #dc2626)")
                                                    }
                                                    onMouseLeave={(e) =>
                                                        (e.currentTarget.style.backgroundColor = "var(--btn-danger-bg, #ef4444)")
                                                    }
                                                >
                                                    {removingIds.has(device.id) ? "Removing..." : "Remove"}
                                                </button>
                                            )}
                                        </div>

                                        {/* Expandable Details */}
                                        {expandedDevices.has(device.id) && (
                                            <div className="border-t border-[var(--border-secondary)] bg-[var(--card-bg-tertiary)] p-4">
                                                <div className="space-y-3">
                                                    <div>
                                                        <p className="text-[var(--text-muted)] text-sm font-medium">ID:</p>
                                                        <p className="text-[var(--text-primary-dark)]">{device.id}</p>
                                                    </div>
                                                    {(getProtocolName(device.protocol_id)) && (
                                                        <div>
                                                            <p className="text-[var(--text-muted)] text-sm font-medium">Protocol:</p>
                                                            <p className="text-[var(--text-primary-dark)]">
                                                                {getProtocolName(device.protocol_id)}
                                                            </p>
                                                        </div>
                                                    )}
                                                    {device.sensors && device.sensors.length > 0 && (
                                                        <div>
                                                            <p className="text-[var(--text-muted)] text-sm font-medium mb-2">
                                                                Sensors ({device.sensors.length}):
                                                            </p>
                                                            <div className="space-y-1">
                                                                {device.sensors.map((sensor) => (
                                                                    <div
                                                                        key={sensor.id}
                                                                        className="text-[var(--text-primary-dark)] text-sm bg-[var(--card-bg-secondary)] rounded p-2"
                                                                    >
                                                                        {sensor.name} ({sensor.type})
                                                                    </div>
                                                                ))}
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
            {toast && (
                <div
                    className="fixed bottom-6 right-6 z-50 px-5 py-3 rounded-lg shadow-lg text-white text-sm font-medium transition-all"
                    style={{ backgroundColor: "var(--btn-danger-bg)" }}
                >
                    ✓ {toast}
                </div>
            )}
        </div>
    );
}
