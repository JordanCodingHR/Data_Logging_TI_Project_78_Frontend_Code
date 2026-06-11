/**
 * Device Details Page
 *
 * Shows detailed information for a single device along with historical
 * data points. Supports table/graph/combined views, custom query ranges,
 * saving queries as measurements, and persisting query state to
 * localStorage. This module contains several helpers for converting
 * dates, persisting queries and fetching data from the API.
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { apiRoutes } from "@/lib/apiRoutes";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { ValueType, NameType } from "recharts/types/component/DefaultTooltipContent";

interface Sensor {
  id: string;
  name: string;
  type: string;
  device_id: string;
  unit_id: number;
  description: string;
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

interface DataPoint {
  timestamp: number;
  value: number;
  sensor_id: string;
}

interface Unit {
  id: number;
  name: string;
  symbol: string;
}

/**
 * SavedQuery
 *
 * Represents the shape persisted to localStorage for a user's custom
 * query. Empty strings indicate unspecified parts of the query.
 */
interface SavedQuery {
  sensorId: string;   // "" means all sensors
  startDate: string;  // "YYYY-MM-DD" or ""
  startTime: string;  // "HH:mm:ss" or ""
  endDate: string;
  endTime: string;
  limit: number;
}

const DEFAULT_LIMIT = 200;

/**
 * Build localStorage key for device queries
 *
 * Namespaces saved queries per-device to avoid collisions.
 */
function getStorageKey(deviceId: string) {
  return `device-query-${deviceId}`;
}

/**
 * Load a previously saved query from localStorage
 *
 * Returns null when no saved query exists or on parse/storage errors.
 */
function loadSavedQuery(deviceId: string): SavedQuery | null {
  try {
    const raw = localStorage.getItem(getStorageKey(deviceId));
    return raw ? (JSON.parse(raw) as SavedQuery) : null;
  } catch {
    return null;
  }
}

/**
 * Persist a query to localStorage
 *
 * Writes the user's custom query so it can be restored on subsequent
 * visits to the device details page.
 */
function saveQuery(deviceId: string, query: SavedQuery) {
  try {
    localStorage.setItem(getStorageKey(deviceId), JSON.stringify(query));
  } catch {
    // ignore storage errors
  }
}

/**
 * Remove persisted query for a device
 */
function clearQuery(deviceId: string) {
  try {
    localStorage.removeItem(getStorageKey(deviceId));
  } catch {
    // ignore
  }
}

/**
 * Convert date + time inputs to epoch milliseconds (local time)
 *
 * Returns null when the date portion is empty or when parsing fails.
 */
function toEpoch(date: string, time: string): number | null {
  if (!date) return null;
  const combined = time ? `${date}T${time}` : `${date}T00:00:00`;
  const ms = new Date(combined).getTime();
  return isNaN(ms) ? null : ms;
}

export default function DeviceDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const deviceId = params.id as string;
  const { session, loading, handleLogout } = useSessionUser();

  const [device, setDevice] = useState<Device | null>(null);
  const [dataPoints, setDataPoints] = useState<DataPoint[]>([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [protocols, setProtocols] = useState<Array<{ id: string; name: string }>>([]);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isDeviceInfoCollapsed, setIsDeviceInfoCollapsed] = useState(false);
  const [isQueryPanelOpen, setIsQueryPanelOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "graph" | "combined">("table");
  const [visibleSensors, setVisibleSensors] = useState<Set<string>>(new Set());
  const [units, setUnits] = useState<Unit[]>([]);
  const [maxDataPoints] = useState(DEFAULT_LIMIT);
  const [isCustomQuery, setIsCustomQuery] = useState(false);

  // Query panel form state
  const [querySensorId, setQuerySensorId] = useState("");
  const [queryStartDate, setQueryStartDate] = useState("");
  const [queryStartTime, setQueryStartTime] = useState("");
  const [queryEndDate, setQueryEndDate] = useState("");
  const [queryEndTime, setQueryEndTime] = useState("");
  const [queryLimit, setQueryLimit] = useState<number | "">(DEFAULT_LIMIT);
  const [queryError, setQueryError] = useState<string | null>(null);

  // Save measurement modal state
  const [showSaveMeasurementModal, setShowSaveMeasurementModal] = useState(false);
  const [saveMeasurementName, setSaveMeasurementName] = useState("");
  const [saveMeasurementDescription, setSaveMeasurementDescription] = useState("");
  const [saveMeasurementLoading, setSaveMeasurementLoading] = useState(false);
  const [saveMeasurementError, setSaveMeasurementError] = useState<string | null>(null);
  const [saveMeasurementSuccess, setSaveMeasurementSuccess] = useState(false);

  // Sensor descriptions panel state
  const [showSensorDescriptions, setShowSensorDescriptions] = useState(false);

  /**
   * Fetch measurement data (POST)
   *
   * Accepts optional sensorId/start/end and a limit. Populates
   * `dataPoints` with the flattened list returned from the API.
   */
  // ─── Fetch data with explicit parameters ─────────────────────────────────────
  const fetchData = useCallback(async (opts: {
    sensorId?: string;
    start?: number;
    end?: number;
    limit: number;
  }) => {
    setDataLoading(true);
    try {
      const body: Record<string, unknown> = { limit: opts.limit };
      if (opts.sensorId) body.sensor_id = opts.sensorId;
      if (opts.start != null) body.start = opts.start;
      if (opts.end != null) body.end = opts.end;


      const dataResponse = await fetch(apiRoutes.data.get(deviceId), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!dataResponse.ok) {
        // Surface validation errors (400) to the query UI so the user
        // can correct their input. Other statuses are treated silently
        // here to avoid changing existing behaviors.
        if (dataResponse.status === 400) {
          try {
            const err = await dataResponse.json();
            // Prefer common fields `error` or `message` but fall back to raw text
            const msg = err?.error || err?.message || JSON.stringify(err);
            setQueryError(String(msg));
          } catch (e) {
            try {
              const txt = await dataResponse.text();
              setQueryError(txt || "Invalid query");
            } catch {
              setQueryError("Invalid query");
            }
          }
        }
        return;
      }

      const data = await dataResponse.json();
      const raw = data.data;
      // Backend returns a single object for one sensor, array for all sensors
      const sensorDataArray: { sensor: string; values: [number, number][] }[] =
          Array.isArray(raw) ? raw : raw ? [raw] : [];

      const allDataPoints: DataPoint[] = [];
      sensorDataArray.forEach((sensorData: { sensor: string; values: [number, number][] }) => {
        const sorted = [...sensorData.values].sort((a, b) => b[0] - a[0]);
        const slice = opts.sensorId ? sorted : sorted.slice(0, opts.limit);
        slice.forEach(([timestamp, value]) => {
          // Guard against null/undefined/non-numeric values which can break
          // rendering code that expects a numeric `value`.
          if (value === null || value === undefined || typeof value !== 'number' || Number.isNaN(value)) {
            // Log a helpful warning for debugging but continue processing other points
            // (avoids blanking the UI when a backend sends an unexpected value).
            // eslint-disable-next-line no-console
            console.warn(`[device page] skipping invalid data point for sensor ${sensorData.sensor}:`, { timestamp, value });
            return;
          }

          allDataPoints.push({ sensor_id: sensorData.sensor, timestamp, value });
        });
      });

      setDataPoints(allDataPoints);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setDataLoading(false);
    }
  }, [deviceId]);

  /**
   * Initial device, protocols and units fetch
   *
   * Loads the device metadata, protocol list and unit definitions in
   * parallel. Handles 404/401 responses with user-facing messages via
   * `fetchError` so the page can show an appropriate error state.
   */
  // ─── Initial device + protocols + units fetch ────────────────────────────────
  useEffect(() => {
    if (!session || !deviceId) return;

    async function fetchDeviceData() {
      setFetchLoading(true);
      setFetchError(null);
      try {
        const deviceResponse = await fetch(apiRoutes.device.getById(deviceId), {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        if (deviceResponse.ok) {
          const deviceData = await deviceResponse.json();
          setDevice(deviceData.data || deviceData);
        } else if (deviceResponse.status === 404) {
          setFetchError("Device not found. It may have been deleted or you don't have permission to access it.");
          return;
        } else if (deviceResponse.status === 401) {
          setFetchError("Your session has expired. Please log in again.");
          return;
        } else {
          setFetchError(`Failed to fetch device (Error: ${deviceResponse.status}). Please try again.`);
          return;
        }

        const [protocolsResponse, unitsResponse] = await Promise.all([
          fetch(apiRoutes.device.protocols, { credentials: "include", headers: { "Content-Type": "application/json" } }),
          fetch(apiRoutes.data.unitGet, { credentials: "include", headers: { "Content-Type": "application/json" } }),
        ]);

        if (protocolsResponse.ok) {
          const d = await protocolsResponse.json();
          setProtocols(d.protocols || []);
        }
        if (unitsResponse.ok) {
          const d = await unitsResponse.json();
          setUnits(d.units || d.data || []);
        }
      } catch (error) {
        console.error("Error fetching device data:", error);
        setFetchError("An unexpected error occurred while loading the device. Please try again.");
      } finally {
        setFetchLoading(false);
      }
    }

    fetchDeviceData();
  }, [session, deviceId]);

  /**
   * Apply URL parameters or restore a saved query
   *
   * When the device loads we prioritize URL query parameters (used for
   * navigating from saved measurements), fall back to saved localStorage
   * queries and finally fetch the default data set.
   */
  // ─── After device loads: apply URL params OR restore saved query OR fetch default ──
  useEffect(() => {
    if (!device) return;

    const urlStartDate = searchParams.get("queryStartDate") ?? "";
    const urlStartTime = searchParams.get("queryStartTime") ?? "";
    const urlEndDate   = searchParams.get("queryEndDate")   ?? "";
    const urlEndTime   = searchParams.get("queryEndTime")   ?? "";
    const hideInfo     = searchParams.get("hideInfo") === "true";

    // Hide device info panel if requested via URL
    if (hideInfo) {
      setIsDeviceInfoCollapsed(true);
    }

    if (urlStartDate && urlEndDate) {
      // Navigated from saved measurements — populate form, open query panel, run query
      setQueryStartDate(urlStartDate);
      setQueryStartTime(urlStartTime);
      setQueryEndDate(urlEndDate);
      setQueryEndTime(urlEndTime);
      setIsQueryPanelOpen(true);
      setIsCustomQuery(true);

      fetchData({
        start: toEpoch(urlStartDate, urlStartTime) ?? undefined,
        end:   toEpoch(urlEndDate,   urlEndTime)   ?? undefined,
        limit: DEFAULT_LIMIT,
      });
    } else {
      // Fall back to persisted localStorage query or plain default
      const saved = loadSavedQuery(deviceId);
      if (saved) {
        setQuerySensorId(saved.sensorId);
        setQueryStartDate(saved.startDate);
        setQueryStartTime(saved.startTime);
        setQueryEndDate(saved.endDate);
        setQueryEndTime(saved.endTime);
        setQueryLimit(saved.limit);
        setIsCustomQuery(true);

        fetchData({
          sensorId: saved.sensorId || undefined,
          start: toEpoch(saved.startDate, saved.startTime) ?? undefined,
          end: toEpoch(saved.endDate, saved.endTime) ?? undefined,
          limit: saved.limit,
        });
      } else {
        fetchData({ limit: maxDataPoints });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device]);

  /**
   * Re-fetch default view when the limit changes
   *
   * Only applies when not using a custom query; changes to the default
   * limit should reload the most recent data up to the new limit.
   */
  // ─── Default view re-fetch when limit changes ────────────────────────────────
  useEffect(() => {
    if (!device || isCustomQuery) return;
    fetchData({ limit: maxDataPoints });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxDataPoints]);

  /**
   * Initialize visible sensors set
   *
   * By default all sensors are visible; this fills the `visibleSensors`
   * set after the device metadata arrives.
   */
  // ─── Initialize visible sensors ──────────────────────────────────────────────
  useEffect(() => {
    if (device && device.sensors.length > 0) {
      setVisibleSensors(new Set(device.sensors.map(s => s.id)));
    }
  }, [device]);

  /**
   * Redirect unauthenticated users
   *
   * Ensure that anonymous users are routed to login once the auth
   * state resolves. Performed inside an effect to avoid changing
   * location during render.
   */
  // ─── Auth redirect ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!loading && !session) {
      router.replace("/auth/login");
    }
  }, [session, loading, router]);

  // ─── Helpers ─────────────────────────────────────────────────────────────────
  const getProtocolName = (protocolId: string) => {
    const protocol = protocols.find(p => p.id === protocolId);
    return protocol ? protocol.name : protocolId;
  };

  const getSensorUnit = (sensorId: string): Unit | undefined => {
    const sensor = device?.sensors.find(s => s.id === sensorId);
    if (!sensor) return undefined;
    return units.find(u => u.id === sensor.unit_id);
  };

  const getDataPointsBySensor = () => {
    const groupedData: { [key: string]: DataPoint[] } = {};
    dataPoints.forEach((point) => {
      if (!groupedData[point.sensor_id]) groupedData[point.sensor_id] = [];
      groupedData[point.sensor_id].push(point);
    });
    Object.keys(groupedData).forEach((sensor) => {
      groupedData[sensor].sort((a, b) => b.timestamp - a.timestamp);
    });
    return groupedData;
  };

  const getSensorGraphData = (sensorId: string) => {
    const groupedData = getDataPointsBySensor();
    return (groupedData[sensorId] || [])
        .sort((a, b) => a.timestamp - b.timestamp)
        .map((point) => {
          const date = new Date(point.timestamp);
          return {
            timestamp: point.timestamp,
            time: date.toLocaleTimeString(),
            dateTime: date.toLocaleString(),
            value: point.value,
          };
        });
  };

  const getCombinedGraphData = () => {
    const groupedData = getDataPointsBySensor();
    const combinedPoints: { [key: number]: { timestamp: number; time: string; dateTime: string; [sensorId: string]: number | string } } = {};
    Object.entries(groupedData).forEach(([sensorId, points]) => {
      if (!visibleSensors.has(sensorId)) return;
      points.forEach((point) => {
        if (!combinedPoints[point.timestamp]) {
          const date = new Date(point.timestamp);
          combinedPoints[point.timestamp] = {
            timestamp: point.timestamp,
            time: date.toLocaleTimeString(),
            dateTime: date.toLocaleString(),
          };
        }
        combinedPoints[point.timestamp][sensorId] = point.value;
      });
    });
    return Object.values(combinedPoints).sort((a, b) => a.timestamp - b.timestamp);
  };

  const memoizedCombinedData = getCombinedGraphData();

  const toggleSensorVisibility = (sensorId: string) => {
    const newVisible = new Set(visibleSensors);
    if (newVisible.has(sensorId)) newVisible.delete(sensorId);
    else newVisible.add(sensorId);
    setVisibleSensors(newVisible);
  };

  const getGraphColor = (index: number): string => {
    const colors = [
      "var(--graph-color-1)",
      "var(--graph-color-2)",
      "var(--graph-color-3)",
      "var(--graph-color-4)",
      "var(--graph-color-5)",
      "var(--graph-color-6)",
      "var(--graph-color-7)",
      "var(--graph-color-8)",
    ];
    return colors[index % colors.length];
  };

  // ─── Custom query submit ──────────────────────────────────────────────────────
  const handleQuerySubmit = () => {
    setQueryError(null);

    const start = toEpoch(queryStartDate, queryStartTime);
    const end = toEpoch(queryEndDate, queryEndTime);

    if ((queryStartDate || queryEndDate) && (!queryStartDate || !queryEndDate)) {
      setQueryError("Please provide both a start and end date, or neither.");
      return;
    }
    if (start != null && end != null && end <= start) {
      setQueryError("End time must be after start time.");
      return;
    }

    const query: SavedQuery = {
      sensorId: querySensorId,
      startDate: queryStartDate,
      startTime: queryStartTime,
      endDate: queryEndDate,
      endTime: queryEndTime,
      limit: queryLimit === "" ? 200 : queryLimit,
    };

    saveQuery(deviceId, query);
    setIsCustomQuery(true);

    fetchData({
      sensorId: querySensorId || undefined,
      start: start ?? undefined,
      end: end ?? undefined,
      limit: queryLimit === "" ? 200 : queryLimit,
    });
  };

  // ─── Reset to default ─────────────────────────────────────────────────────────
  const handleResetToDefault = () => {
    clearQuery(deviceId);
    setIsCustomQuery(false);
    setQuerySensorId("");
    setQueryStartDate("");
    setQueryStartTime("");
    setQueryEndDate("");
    setQueryEndTime("");
    setQueryLimit(DEFAULT_LIMIT);
    setQueryError(null);
    fetchData({ limit: maxDataPoints });
  };

  // ─── Save Measurement ─────────────────────────────────────────────────────────
  const handleSaveMeasurementClick = () => {
    setSaveMeasurementError(null);
    setSaveMeasurementSuccess(false);
    setSaveMeasurementName("");
    setSaveMeasurementDescription("");
    setShowSaveMeasurementModal(true);
  };

  const handleSaveMeasurementSubmit = async () => {
    setSaveMeasurementError(null);

    // Validate that both start and end dates are provided
    if (!queryStartDate || !queryEndDate) {
      setSaveMeasurementError("Both start and end dates are required to save a measurement.");
      return;
    }

    // Validate that name is provided
    if (!saveMeasurementName.trim()) {
      setSaveMeasurementError("Measurement name is required.");
      return;
    }

    // Convert dates and times to ISO format timestamps
    const startTime = toEpoch(queryStartDate, queryStartTime);
    const endTime = toEpoch(queryEndDate, queryEndTime);

    if (startTime === null || endTime === null) {
      setSaveMeasurementError("Invalid date or time format.");
      return;
    }

    if (endTime <= startTime) {
      setSaveMeasurementError("End time must be after start time.");
      return;
    }

    setSaveMeasurementLoading(true);
    try {
      const response = await fetch(apiRoutes.savedMeasurement.create, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: deviceId,
          start_time: new Date(startTime).toISOString(),
          end_time: new Date(endTime).toISOString(),
          name: saveMeasurementName.trim(),
          description: saveMeasurementDescription.trim() || null,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        setSaveMeasurementError(error.error || "Failed to save measurement.");
        return;
      }

      setSaveMeasurementSuccess(true);
      setTimeout(() => {
        setShowSaveMeasurementModal(false);
        setSaveMeasurementSuccess(false);
      }, 2000);
    } catch (error) {
      console.error("Error saving measurement:", error);
      setSaveMeasurementError("An error occurred while saving the measurement. Please try again.");
    } finally {
      setSaveMeasurementLoading(false);
    }
  };

  // ─── Loading / error states ───────────────────────────────────────────────────
  if (loading || fetchLoading || !device) {
    if (fetchError && !loading && !fetchLoading) {
      return (
          <div className="min-h-screen bg-[var(--page-bg)] flex">
            <SideMenu onLogout={handleLogout} session={session} />
            <div className="flex-1 px-12">
                <div className="pt-8 pl-8">
                <h1 className="text-3xl font-semibold text-[var(--text-primary)]">Device Details</h1>
              </div>
              <div className="mt-8 ml-8 mr-8">
                <div className="rounded-lg p-6" style={{ backgroundColor: "var(--warning-bg)", border: "1px solid var(--warning-border)" }}>
                  <h2 className="text-lg font-semibold mb-2" style={{ color: "var(--warning-text-secondary)" }}>Error Loading Device</h2>
                  <p className="mb-4" style={{ color: "var(--warning-text)" }}>{fetchError}</p>
                  <div className="flex gap-4">
                    <button onClick={() => router.push("/devices")} className="px-6 py-2 text-white font-medium rounded-lg transition-colors" style={{ backgroundColor: "var(--btn-danger-bg)" }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--btn-danger-bg-hover)"} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-danger-bg)"}>
                      Back to Devices
                    </button>
                    <button onClick={() => window.location.reload()} className="px-6 py-2 font-medium rounded-lg transition-colors" style={{ backgroundColor: "var(--btn-secondary-bg)", color: "var(--text-primary-dark)" }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--btn-secondary-bg-hover)"} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-secondary-bg)"}>
                      Try Again
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
      );
    }
    return <LoadingSpinner />;
  }

  if (!session) return null;

  const tooltipStyle = {
    contentStyle: {
      backgroundColor: "var(--card-bg-primary)",
      border: "1px solid var(--border-secondary)",
      borderRadius: "8px",
      color: "var(--text-primary-dark)",
    },
    labelStyle: { color: "var(--text-muted)", marginBottom: "4px" },
    itemStyle: { color: "var(--text-primary-dark)" },
  };

  return (
      <div className="min-h-screen bg-[var(--page-bg)] flex">
        <SideMenu onLogout={handleLogout} session={session} />

        {/* Main Content */}
        <div className="flex-1 flex">

          {/* Side Panel */}
          <div className="w-64 bg-[var(--card-bg-primary)] border-r border-[var(--border-secondary)] p-6 overflow-y-auto ml-7.5">
            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Display Options</h3>

            <div className="mb-6">
              <p className="text-[var(--text-muted)] text-sm font-medium mb-3">View Mode:</p>
              <div className="space-y-2">
                {(["table", "graph", "combined"] as const).map((mode) => (
                    <button
                        key={mode}
                        onClick={() => setViewMode(mode)}
                        className={`w-full px-3 py-2 rounded text-sm font-medium transition-colors ${
                            viewMode === mode
                                ? "bg-blue-500 text-white"
                                 : "bg-[var(--card-bg-secondary)] text-[var(--text-primary-dark)] hover:bg-[var(--border-secondary)]"
                        }`}
                    >
                      {mode === "table" ? "Table" : mode === "graph" ? "Graph" : "Combined Graph"}
                    </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--border-secondary)] pt-4">
              <p className="text-[var(--text-muted)] text-sm font-medium mb-3">Visible Sensors:</p>
              <div className="space-y-2">
                {device?.sensors.map((sensor) => (
                    <label key={sensor.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                          type="checkbox"
                          checked={visibleSensors.has(sensor.id)}
                          onChange={() => toggleSensorVisibility(sensor.id)}
                          className="w-4 h-4 rounded"
                      />
                      <span className="text-[var(--text-primary-dark)] text-sm">{sensor.name}</span>
                    </label>
                ))}
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 px-12 overflow-y-auto">

             {/* ── Header row ── */}
             <div className="pt-8 pl-8 flex items-center gap-3 flex-wrap">
               <h1 className="text-3xl font-semibold text-[var(--text-primary)]">Device Details</h1>

               <button
                   onClick={() => setIsDeviceInfoCollapsed(!isDeviceInfoCollapsed)}
                   className={`px-4 py-2 font-medium rounded-lg transition-colors border ${
                       isDeviceInfoCollapsed
                           ? "bg-[var(--card-bg-primary)] hover:bg-[var(--card-bg-secondary)] text-[var(--text-primary-dark)] border-[var(--border-secondary)]"
                           : "bg-blue-500 text-white border-blue-500"
                   }`}
               >
                 {isDeviceInfoCollapsed ? "Show" : "Hide"} Info
               </button>

               <button
                   onClick={() => setShowSensorDescriptions(!showSensorDescriptions)}
                   className={`px-4 py-2 font-medium rounded-lg transition-colors border ${
                       showSensorDescriptions
                           ? "bg-blue-500 text-white border-blue-500"
                           : "bg-[var(--card-bg-primary)] hover:bg-[var(--card-bg-secondary)] text-[var(--text-primary-dark)] border-[var(--border-secondary)]"
                   }`}
               >
                 {showSensorDescriptions ? "Hide" : "View"} Sensor Descriptions
               </button>

               <button
                   onClick={() => setIsQueryPanelOpen(!isQueryPanelOpen)}
                   className={`px-4 py-2 font-medium rounded-lg transition-colors border ${
                       isQueryPanelOpen
                           ? "bg-blue-500 text-white border-blue-500"
                            : "bg-[var(--card-bg-primary)] hover:bg-[var(--card-bg-secondary)] text-[var(--text-primary-dark)] border-[var(--border-secondary)]"
                   }`}
               >
                 {isQueryPanelOpen ? "Hide Query" : "Custom Query"}
               </button>

               <button
                   onClick={() => router.push(`/devices/${deviceId}/live`)}
                    className="px-4 py-2 bg-[var(--btn-management-bg)] hover:bg-[var(--btn-management-bg-hover)] text-white font-medium rounded-lg transition-colors"
               >
                 View Live
               </button>

              {isCustomQuery && (
                  <button
                      onClick={handleResetToDefault}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-medium rounded-lg transition-colors"
                  >
                    Reset to Default
                  </button>
              )}

              {isCustomQuery && (
                  <span className="text-xs px-2 py-1 rounded-full font-medium" style={{ backgroundColor: "var(--btn-success-bg)", color: "white" }}>
                    Custom query active
                  </span>
              )}
            </div>

            {/* ── Custom Query Panel ── */}
            {isQueryPanelOpen && (
                <div className="mt-4 ml-8 mr-8">
                  <div className="bg-[var(--card-bg-primary)] rounded-lg p-6 border border-[var(--border-secondary)]">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-semibold text-[var(--text-primary)]">Query Options</h2>
                      <button
                          onClick={handleSaveMeasurementClick}
                          className="px-4 py-2 bg-[var(--btn-success-bg)] hover:bg-[var(--btn-success-bg-hover)] text-[var(--text-primary)] font-medium rounded-lg transition-colors"
                      >
                        Save Measurement
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">

                      {/* Sensor selector */}
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--text-muted)] text-sm font-medium">Sensor</label>
                        <select
                            value={querySensorId}
                            onChange={(e) => setQuerySensorId(e.target.value)}
                            className="px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2"
                            style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                        >
                          <option value="">All sensors</option>
                          {device.sensors.map((s) => (
                              <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      {/* Limit */}
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--text-muted)] text-sm font-medium">Limit (max data points)</label>
                        <input
                            type="number"
                            min="1"
                            max="1000"
                            value={queryLimit}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === "") {
                                setQueryLimit("");
                              } else {
                                const n = parseInt(val);
                                if (!isNaN(n)) setQueryLimit(Math.min(1000, Math.max(1, n)));
                              }
                            }}                            className="px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2"
                            style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                        />
                      </div>

                      <div className="hidden xl:block" />

                      {/* Start */}
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--text-muted)] text-sm font-medium">Start date</label>
                        <input
                            type="date"
                            value={queryStartDate}
                            onChange={(e) => setQueryStartDate(e.target.value)}
                            className="px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2"
                            style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-(--text-muted\) text-sm font-medium">Start time</label>
                        <input
                            type="time"
                            step="1"
                            value={queryStartTime}
                            onChange={(e) => setQueryStartTime(e.target.value)}
                            className="px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2"
                            style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                        />
                      </div>

                      <div className="hidden xl:block" />

                      {/* End */}
                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--text-muted)] text-sm font-medium">End date</label>
                        <input
                            type="date"
                            value={queryEndDate}
                            onChange={(e) => setQueryEndDate(e.target.value)}
                            className="px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2"
                            style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className="text-[var(--text-muted)] text-sm font-medium">End time</label>
                        <input
                            type="time"
                            step="1"
                            value={queryEndTime}
                            onChange={(e) => setQueryEndTime(e.target.value)}
                            className="px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    <p className="text-[var(--text-muted)] text-xs mt-3">
                      Leave start/end empty to fetch the most recent data. Leave sensor empty to fetch all sensors.
                    </p>

                    {queryError && (
                        <p className="mt-3 text-sm" style={{ color: "var(--text-error)" }}>{queryError}</p>
                    )}

                    <div className="mt-4 flex gap-3">
                      <button
                          onClick={handleQuerySubmit}
                          disabled={dataLoading}
                          className="px-6 py-2 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                          style={{ backgroundColor: "var(--btn-success-bg)" }}
                          onMouseEnter={(e) => !dataLoading && (e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)")}
                          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-success-bg)"}
                      >
                        {dataLoading ? "Loading…" : "Apply Query"}
                      </button>
                      {isCustomQuery && (
                          <button
                              onClick={handleResetToDefault}
                              className="px-6 py-2 bg-[var(--card-bg-secondary)] hover:bg-[var(--border-secondary)] text-[var(--text-primary-dark)] font-medium rounded-lg transition-colors border border-[var(--border-secondary)]"
                          >
                            Reset to Default
                          </button>
                      )}
                    </div>
                  </div>
                </div>
            )}

            {/* ── Save Measurement Modal ── */}
            {showSaveMeasurementModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                  <div className="bg-[var(--card-bg-primary)] rounded-lg p-6 border border-[var(--border-secondary)] w-full max-w-md mx-4">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Save Measurement</h3>

                    {saveMeasurementSuccess ? (
                        <div className="mb-4 p-3 rounded-lg" style={{ backgroundColor: "var(--btn-success-bg)", color: "white" }}>
                          <p className="font-medium">✓ Measurement saved successfully!</p>
                        </div>
                    ) : (
                        <>
                          <div className="mb-4">
                            <label className="text-[var(--text-muted)] text-sm font-medium block mb-2">
                              Measurement Name *
                            </label>
                            <input
                                type="text"
                                value={saveMeasurementName}
                                onChange={(e) => setSaveMeasurementName(e.target.value)}
                                placeholder="Enter measurement name"
                                className="w-full px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2"
                                style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                            />
                          </div>

                          <div className="mb-4">
                            <label className="text-[var(--text-muted)] text-sm font-medium block mb-2">
                              Description (Optional)
                            </label>
                            <textarea
                                value={saveMeasurementDescription}
                                onChange={(e) => setSaveMeasurementDescription(e.target.value)}
                                placeholder="Enter measurement description"
                                className="w-full px-3 py-2 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-md text-[var(--text-primary-dark)] focus:outline-none focus:ring-2"
                                style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
                                rows={3}
                            />
                          </div>

                          <div className="mb-4 p-3 rounded-lg bg-[var(--card-bg-secondary)] text-sm text-[var(--text-primary-dark)]">
                            <p className="font-medium mb-2">Query Details:</p>
                            <p>Start: {queryStartDate} {queryStartTime}</p>
                            <p>End: {queryEndDate} {queryEndTime}</p>
                            <p>Sensor: {querySensorId ? device?.sensors.find(s => s.id === querySensorId)?.name : "All sensors"}</p>
                          </div>

                          {saveMeasurementError && (
                              <div className="mb-4 p-3 rounded-lg" style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning-text)" }}>
                                <p className="text-sm font-medium">{saveMeasurementError}</p>
                              </div>
                          )}

                          <div className="flex gap-3">
                            <button
                                onClick={handleSaveMeasurementSubmit}
                                disabled={saveMeasurementLoading}
                                className="flex-1 px-4 py-2 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                                style={{ backgroundColor: "var(--btn-success-bg)" }}
                                onMouseEnter={(e) => !saveMeasurementLoading && (e.currentTarget.style.backgroundColor = "var(--btn-success-bg-hover)")}
                                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-success-bg)"}
                            >
                              {saveMeasurementLoading ? "Saving…" : "Save"}
                            </button>
                            <button
                                onClick={() => setShowSaveMeasurementModal(false)}
                                disabled={saveMeasurementLoading}
                                className="flex-1 px-4 py-2 bg-[var(--card-bg-secondary)] hover:bg-[var(--border-secondary)] text-[var(--text-primary-dark)] font-medium rounded-lg transition-colors border border-[var(--border-secondary)] disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </>
                    )}
                  </div>
                </div>
             )}

             {/* ── Sensor Descriptions Panel ── */}
             {showSensorDescriptions && (
                 <div className="mt-4 ml-8 mr-8">
                   <div className="bg-[var(--card-bg-primary)] rounded-lg p-6 border border-[var(--border-secondary)]">
                     <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Sensor Descriptions</h2>

                     {device?.sensors && device.sensors.length > 0 ? (
                         (() => {
                           const sensorsWithDescriptions = device.sensors.filter(s => s.description && s.description.trim());
                           return sensorsWithDescriptions.length > 0 ? (
                               <div className="space-y-3">
                                 {sensorsWithDescriptions.map((sensor) => (
                                     <div key={sensor.id} className="bg-[var(--card-bg-secondary)] rounded-lg p-4">
                                       <h3 className="text-[var(--text-primary-dark)] font-semibold mb-2">{sensor.name}</h3>
                                       <p className="text-[var(--text-primary-dark)] text-sm whitespace-pre-wrap break-words">{sensor.description}</p>
                                     </div>
                                 ))}
                               </div>
                           ) : (
                               <div className="text-center py-6">
                                 <p className="text-[var(--text-muted-dark)]">No sensor descriptions available</p>
                               </div>
                           );
                         })()
                     ) : (
                         <div className="text-center py-6">
                           <p className="text-[var(--text-muted-dark)]">No sensors connected to this device</p>
                         </div>
                     )}
                   </div>
                 </div>
             )}

             {/* ── Device Information ── */}
             {!isDeviceInfoCollapsed && (
                <div className="mt-8 ml-8 mr-8 mb-6">
                  <div className="bg-[var(--card-bg-primary)] rounded-lg p-6">
                    <div className="space-y-4">
                      <div>
                        <p className="text-[var(--text-muted)] text-sm font-medium">Name:</p>
                        <p className="text-[var(--text-primary-dark)] text-lg font-semibold">{device.name}</p>
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)] text-sm font-medium">Device ID:</p>
                        <p className="text-[var(--text-primary-dark)] break-all">{device.id}</p>
                      </div>
                      {device.description && (
                          <div>
                            <p className="text-[var(--text-muted)] text-sm font-medium">Description:</p>
                            <p className="text-[var(--text-primary-dark)]">{device.description}</p>
                          </div>
                      )}
                      <div>
                        <p className="text-[var(--text-muted)] text-sm font-medium">Protocol:</p>
                        <p className="text-[var(--text-primary-dark)]">{getProtocolName(device.protocol_id)}</p>
                      </div>
                      {device.sensors && device.sensors.length > 0 && (
                          <div>
                            <p className="text-[var(--text-muted)] text-sm font-medium mb-2">
                              Sensors ({device.sensors.length}):
                            </p>
                            <div className="space-y-2">
                              {device.sensors.map((sensor) => (
                                  <div key={sensor.id} className="bg-[var(--card-bg-secondary)] rounded p-3">
                                    <p className="text-[var(--text-primary-dark)] font-medium">{sensor.name}</p>
                                    <p className="text-[var(--text-muted)] text-sm">Type: {sensor.type}</p>
                                  </div>
                              ))}
                            </div>
                          </div>
                      )}
                    </div>
                  </div>
                </div>
            )}

            {/* ── Data Points ── */}
            <div className="ml-8 mr-8 mb-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-semibold text-[var(--text-primary)]">Data Points</h2>
              </div>

              {dataLoading ? (
                  <LoadingSpinner />
              ) : dataPoints.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="bg-[var(--card-bg-primary)] rounded-lg p-6">
                      <p className="text-[var(--text-muted-dark)] text-lg">No data points available</p>
                    </div>
                  </div>
              ) : viewMode === "table" ? (
                  <div className="flex flex-wrap gap-6">
                    {Object.entries(getDataPointsBySensor()).map(([sensorId, sensorDataPoints]) =>
                            visibleSensors.has(sensorId) && (
                                <div key={sensorId} className="bg-[var(--card-bg-primary)] rounded-lg p-6 shrink-0" style={{ minWidth: "fit-content" }}>
                                  <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
                                    {device.sensors.find(s => s.id === sensorId)?.name ?? sensorId}
                                  </h3>
                                  <div className="overflow-x-auto">
                                    <table className="whitespace-nowrap">
                                      <thead>
                                      <tr className="border-b border-[var(--border-secondary)]">
                                        <th className="text-left py-3 px-4 font-semibold text-[var(--text-muted)]">Timestamp</th>
                                        <th className="text-left py-3 px-4 font-semibold text-[var(--text-muted)]">
                                          Value{getSensorUnit(sensorId) ? ` (${getSensorUnit(sensorId)!.symbol})` : ""}
                                        </th>
                                      </tr>
                                      </thead>
                                      <tbody>
                                      {sensorDataPoints.map((point, index) => (
                                          <tr key={index} className="border-b border-[var(--border-secondary)] hover:bg-[var(--card-bg-secondary)] transition-colors">
                                            <td className="py-3 px-4 text-[var(--text-primary-dark)] text-sm">
                                              {new Date(point.timestamp).toLocaleString()}
                                            </td>
                                            <td className="py-3 px-4 text-[var(--text-primary-dark)] text-sm font-medium">
                                              {point.value}
                                            </td>
                                          </tr>
                                      ))}
                                      </tbody>
                                    </table>
                                  </div>
                                  <div className="mt-3 text-[var(--text-muted)] text-xs">
                                    {sensorDataPoints.length} point{sensorDataPoints.length !== 1 ? "s" : ""}
                                  </div>
                                </div>
                            )
                    )}
                  </div>
              ) : viewMode === "graph" ? (
                  <div className="space-y-8">
                    {Object.keys(getDataPointsBySensor()).map((sensorId) =>
                            visibleSensors.has(sensorId) && (
                                <div key={sensorId} className="bg-[var(--card-bg-primary)] rounded-lg p-6">
                                  <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
                                    {device.sensors.find(s => s.id === sensorId)?.name ?? sensorId}
                                  </h3>
                                  <ResponsiveContainer width="100%" height={300}>
                                    <LineChart data={getSensorGraphData(sensorId)}>
                                      <CartesianGrid strokeDasharray="3 3" />
                                      <XAxis dataKey="timestamp" tickFormatter={(ts) => new Date(ts).toLocaleTimeString()} />
                                      <YAxis
                                          label={{
                                            value: getSensorUnit(sensorId)?.symbol ?? "",
                                            angle: -90,
                                            position: "insideLeft",
                                            offset: 10,
                                            style: { fill: "var(--text-muted)", fontSize: 12 },
                                          }}
                                      />
                                      <Tooltip
                                          {...tooltipStyle}
                                          formatter={(val: ValueType | undefined) => {
                                            const unit = getSensorUnit(sensorId);
                                            return [`${val} ${unit?.symbol ?? ""}`.trim(), unit?.name ?? "Value"];
                                          }}
                                          labelFormatter={(label) => {
                                            const ts = Number(label);
                                            return !isNaN(ts) ? new Date(ts).toLocaleString() : String(label);
                                          }}
                                      />
                                      <Line type="monotone" dataKey="value" stroke="#3b82f6" dot={false} />
                                    </LineChart>
                                  </ResponsiveContainer>
                                </div>
                            )
                    )}
                  </div>
              ) : (
                  <div className="bg-[var(--card-bg-primary)] rounded-lg p-6">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">All Sensors</h3>
                    <ResponsiveContainer width="100%" height={400}>
                      <LineChart data={getCombinedGraphData()}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="timestamp" tickFormatter={(ts) => new Date(ts).toLocaleTimeString()} />
                        <YAxis />
                        <Tooltip
                            {...tooltipStyle}
                            formatter={(val: ValueType | undefined, name: NameType | undefined) => {
                              const unit = getSensorUnit(String(name));
                              return [`${val} ${unit?.symbol ?? ""}`.trim(), String(name)];
                            }}
                            labelFormatter={(label) => {
                              const ts = Number(label);
                              return !isNaN(ts) ? new Date(ts).toLocaleString() : String(label);
                            }}
                        />
                        <Legend />
                        {Object.keys(getDataPointsBySensor()).map((sensorId, index) =>
                                visibleSensors.has(sensorId) && (
                                    <Line
                                        key={sensorId}
                                        type="monotone"
                                        dataKey={sensorId}
                                        dot={false}
                                        stroke={getGraphColor(index)}
                                    />
                                )
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
              )}
            </div>

            {/* Back Button */}
            <div className="ml-8 mr-8 mb-8">
              <button
                  onClick={() => router.back()}
                  className="px-6 py-2 bg-[var(--btn-secondary-bg)] hover:bg-[var(--btn-secondary-bg-hover)] text-[var(--btn-secondary-text)] font-medium rounded-lg transition-colors"
              >
                Back to Devices
              </button>
            </div>

          </div>
        </div>
      </div>
  );
}
