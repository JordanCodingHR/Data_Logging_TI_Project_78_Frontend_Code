'use client';

/**
 * Live Device Page
 *
 * Displays a real-time stream of measurements for a single device. The
 * page loads recent historical data on open, subscribes to a WebSocket
 * via the `useDeviceLive` hook and merges incoming points into the
 * existing dataset while preserving uniqueness and limiting total
 * points to `MAX_POINTS`.
 */

import { useState, useRef, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useDeviceLive, LiveDataPoint } from '@/app/hooks/useDeviceLive';
import SideMenu from '@/components/SideMenu';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useSessionUser } from '@/app/hooks/useSessionUser';
import { apiRoutes } from '@/lib/apiRoutes';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,} from 'recharts';
import type { ValueType, NameType } from 'recharts/types/component/DefaultTooltipContent';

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

const DEFAULT_LIMIT = 100;


// Use CSS variables defined in app/globals.css for graph colors.
const GRAPH_COLOR_COUNT = 8;
const graphColorVar = (i: number) => `var(--graph-color-${(i % GRAPH_COLOR_COUNT) + 1})`;

// ─── Constants ────────────────────────────────────────────────────────────────
const MAX_POINTS = 100;


// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LiveDevicePage() {
    const router = useRouter();
    const params = useParams();
    const deviceId = params.id as string;
    const { session, loading, handleLogout } = useSessionUser();

    const [device, setDevice] = useState<Device | null>(null);
    const [dataPoints, setDataPoints] = useState<DataPoint[]>([]);
    const [deviceLoading, setDeviceLoading] = useState(true);
    const [viewMode, setViewMode]       = useState<'table' | 'graph' | 'combined'>('table');
    const [visibleSensors, setVisibleSensors] = useState<Set<string>>(new Set());
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [fetchLoading, setFetchLoading] = useState(true);
    const [units, setUnits] = useState<Unit[]>([]);
    const [protocols, setProtocols] = useState<Array<{ id: string; name: string }>>([]);



    // ── WebSocket (live subscription) ─────────────────────────────────────
    // The `useDeviceLive` hook returns streaming points which we merge
    // into the UI state. We track how many WS points we've consumed so
    // duplicates are not re-applied.
    const { points: wsPoints, connected, error, clearPoints: clearWsPoints } = useDeviceLive(deviceId, {
        onSubscribed: (cid) => console.log('[live] subscribed:', cid),
    });

    // Track how many wsPoints we have already consumed
    const consumedWsCountRef = useRef(0);

    /**
     * Initial fetch for device metadata and recent points
     *
     * Loads device info and up to `MAX_POINTS` recent measurements in
     * parallel to populate the initial UI state before live updates
     * begin arriving.
     */
    // ── Initial fetch ─────────────────────────────────────────────────----
    useEffect(() => {
        if (!session || !deviceId) return;
        async function load() {
            try {
                const [deviceRes, dataRes, unitsRes] = await Promise.all([
                    fetch(apiRoutes.device.getById(deviceId!), {
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                    }),
                    fetch(apiRoutes.data.get(deviceId!), {
                        method: 'POST',
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ limit: MAX_POINTS }),
                    }),
                    fetch(apiRoutes.data.unitGet, {
                        credentials: 'include',
                        headers: { 'Content-Type': 'application/json' },
                    }),
                ]);

                if (deviceRes.ok) {
                    const data   = await deviceRes.json();
                    const raw = (data.data || data) as Device;
                    setDevice(raw);
                    setVisibleSensors(new Set(raw.sensors.map(s => s.id)));
                }

                if (unitsRes.ok) {
                    const d = await unitsRes.json();
                    setUnits(d.units || d.data || []);
                }

                if (dataRes.ok) {
                    const data = await dataRes.json();
                    const raw  = data.data;
                    const sensorDataArray: { sensor: string; values: [number, number][] }[] =
                        Array.isArray(raw) ? raw : raw ? [raw] : [];

                    const allDataPoints: DataPoint[] = [];
                    sensorDataArray.forEach((sensorData: { sensor: string; values: [number, number][] }) => {
                        const sorted = [...sensorData.values].sort((a, b) => b[0] - a[0]);
                        const slice =  sensorData.sensor ? sorted : sorted.slice(0, MAX_POINTS);
                        slice.forEach(([timestamp, value]) => {
                            // Guard against missing/null/NaN values coming from the API.
                            if (value === null || value === undefined || typeof value !== 'number' || Number.isNaN(value)) {
                                // eslint-disable-next-line no-console
                                console.warn(`[live page] skipping invalid data point for sensor ${sensorData.sensor}:`, { timestamp, value });
                                return;
                            }

                            allDataPoints.push({ sensor_id: sensorData.sensor, timestamp, value });
                        });
                    });
                    setDataPoints(allDataPoints);
                }
            } catch (e) {
                console.error('Error loading device/data:', e);
            } finally {
                setDeviceLoading(false);
            }
        }
        load();
    }, [session, deviceId]);

    /**
     * Merge WebSocket points into dataPoints
     *
     * Converts incoming LiveDataPoint timestamps to numeric epoch
     * milliseconds and merges them into the existing array while
     * removing duplicates and keeping the newest `MAX_POINTS`.
     */
    // ── Merge WS points ─────────────────────────────────────────────────--
    // Convert LiveDataPoint (with ISO string timestamp) to DataPoint (with numeric timestamp)
    useEffect(() => {
        if (wsPoints.length === 0) return;

        const newPoints = wsPoints.slice(consumedWsCountRef.current);

        if (newPoints.length === 0) return;

        consumedWsCountRef.current = wsPoints.length;

        setDataPoints(prev => {
            // Coerce incoming WS point fields to expected numeric types.
            // Some backends may send numbers as strings; handle that gracefully.
            const convertedNew: DataPoint[] = newPoints.map(p => {
                // sensor_id must exist
                if (!p.sensor_id) {
                    console.warn('[live page] ignoring WS point without sensor_id:', p);
                    return null;
                }

                // Normalize timestamp: accept ISO string or numeric epoch
                let ts: number;
                if (typeof p.timestamp === 'string') {
                    ts = Date.parse(p.timestamp);
                } else {
                    ts = Number(p.timestamp);
                }

                // Normalize value to number (handles numeric strings)
                const val = Number(p.value);

                if (!isFinite(ts) || !isFinite(val)) {
                    // eslint-disable-next-line no-console
                    console.warn('[live page] ignoring malformed WS point (invalid ts/value):', p, { ts, val });
                    return null;
                }

                return { sensor_id: p.sensor_id, timestamp: ts, value: val } as DataPoint;
            }).filter(Boolean) as DataPoint[];

            const combined = [...prev, ...convertedNew];

            const seen = new Set<string>();

            const unique = combined.filter(p => {
                const key = `${p.sensor_id}-${p.timestamp}`;

                if (seen.has(key)) return false;

                seen.add(key);

                return true;
            });

            unique.sort((a, b) => b.timestamp - a.timestamp);

            return unique.slice(0, MAX_POINTS);
        });
    }, [wsPoints]);

    /**
     * Redirect unauthenticated users to login
     */
    // ── Auth redirect ─────────────────────────────────────────────────----
    useEffect(() => {
        if (!loading && !session) router.replace('/auth/login');
    }, [session, loading, router]);

    const handleClearData = () => { setDataPoints([]); clearWsPoints(); consumedWsCountRef.current = 0; };

    if (loading || deviceLoading) return <LoadingSpinner />;
    if (!session || !device)      return null;

    // ── Derive grouped data ───────────────────────────────────────────────

    // ─── Helpers ─────────────────────────────────────────────────────────────────
    const getSensorUnit = (sensorId: string): Unit | undefined => {
        const sensor = device?.sensors.find(s => s.id === sensorId);
        if (!sensor) return undefined;
        return units.find(u => u.id === sensor.unit_id);
    };

    // Group by sensor, sorted newest-first (for table)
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

    // FIX: store numeric timestamp as dataKey so labelFormatter can convert it,
    // and add dateTime for reference (mirrors the working device details page).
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

    // FIX: store numeric timestamp + dateTime (mirrors the working device details page).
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

    const tooltipStyle = {
        contentStyle: { backgroundColor: 'var(--card-bg-primary)', border: '1px solid var(--border-secondary)', borderRadius: '8px', color: 'var(--text-primary-dark)' },
        labelStyle:   { color: 'var(--text-muted)', marginBottom: '4px' },
        itemStyle:    { color: 'var(--text-primary-dark)' },
    };

    const groupedData = getDataPointsBySensor();

    const allSensorIds = Object.keys(groupedData);

    const visibleSensorIds = allSensorIds.filter((sensorId) =>
        visibleSensors.has(sensorId)
    );

    const allPoints = dataPoints;

    // ── Render ────────────────────────────────────────────────────────────

    return (
        <div className="min-h-screen bg-[var(--page-bg)] flex">
            <SideMenu onLogout={handleLogout} session={session} />

            <div className="flex-1 flex">
                {/* ── Side Panel ── */}
                <div className="w-64 bg-[var(--card-bg-primary)] border-r border-[var(--border-secondary)] p-6 overflow-y-auto ml-7.5">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">Live Settings</h3>
                    <div className="space-y-4">

                        <div>
                            <p className="text-[var(--text-muted)] text-sm font-medium mb-3">View Mode:</p>
                            <div className="space-y-2">
                                {(['table', 'graph', 'combined'] as const).map(mode => (
                                    <button key={mode} onClick={() => setViewMode(mode)}
                                            className={`w-full px-3 py-2 rounded text-sm font-medium transition-colors ${viewMode === mode ? 'bg-blue-500 text-white' : 'bg-[var(--card-bg-secondary)] text-[var(--text-primary-dark)] hover:bg-[var(--border-secondary)]'}`}>
                                        {mode === 'table' ? 'Table' : mode === 'graph' ? 'Graph' : 'Combined Graph'}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="border-t border-[var(--border-secondary)] pt-4">
                            <p className="text-[var(--text-muted)] text-sm font-medium mb-3">Visible Sensors:</p>
                            <div className="space-y-2">
                                {device.sensors.map(sensor => (
                                    <label key={sensor.id} className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" className="w-4 h-4 rounded"
                                               checked={visibleSensors.has(sensor.id)}
                                               onChange={() => setVisibleSensors(prev => {
                                                   const next = new Set(prev);
                                                   next.has(sensor.id) ? next.delete(sensor.id) : next.add(sensor.id);
                                                   return next;
                                               })} />
                                        <span className="text-[var(--text-primary-dark)] text-sm">{sensor.name}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="border-t border-[var(--border-secondary)] pt-4">
                            <p className="text-[var(--text-muted)] text-sm font-medium mb-2">Connection Status</p>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '6px', fontSize: '0.85rem', background: connected ? 'var(--btn-success-bg)' : 'var(--btn-danger-bg)', color: 'white', width: '100%', justifyContent: 'center' }}>
                                <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'white' }} />
                                {connected ? 'Connected' : 'Reconnecting…'}
                            </div>
                        </div>


                        <div>
                            <button onClick={handleClearData} style={{ width: '100%', padding: '0.75rem 1rem', border: '1px solid var(--border-secondary)', borderRadius: 6, background: 'var(--card-bg-secondary)', cursor: 'pointer', fontSize: '0.9rem', color: 'var(--text-primary-dark)', fontFamily: 'system-ui' }}>
                                Clear All Data
                            </button>
                        </div>

                        <div className="border-t border-[var(--border-secondary)] pt-4">
                            <p className="text-[var(--text-muted)] text-sm font-medium mb-1">Device</p>
                            <p className="text-[var(--text-primary-dark)] font-medium">{device.name}</p>
                            <p className="text-[var(--text-muted)] text-xs mt-1 break-all">{deviceId}</p>
                        </div>
                        <div>
                            <p className="text-[var(--text-muted)] text-sm font-medium mb-1">Data Points</p>
                            <p className="text-[var(--text-primary-dark)] font-medium">{allPoints.length} / {MAX_POINTS}</p>
                        </div>
                    </div>
                </div>

                {/* ── Main Content ── */}
                <div className="flex-1 px-12 overflow-y-auto">
                    <div className="pt-8 pl-8 flex items-center justify-between mb-6">
                        <h1 className="text-3xl font-semibold text-[var(--text-primary)]">Live Data — {device.name}</h1>
                        <button onClick={() => router.back()} style={{ padding: '0.5rem 1rem', border: '1px solid var(--border-secondary)', borderRadius: 6, background: 'var(--card-bg-secondary)', cursor: 'pointer', fontSize: '0.9rem', color: 'var(--text-primary-dark)', fontFamily: 'system-ui' }}>
                            ← Back
                        </button>
                    </div>
                    {error && (
                        <div className="ml-8 mr-8 mb-6 rounded-lg p-4" style={{ backgroundColor: 'var(--warning-bg)', border: '1px solid var(--warning-border)' }}>
                            <p style={{ color: 'var(--text-error)', margin: 0 }}>⚠ {error}</p>
                        </div>
                    )}

                    {allPoints.length === 0 && (
                        <div className="ml-8 mr-8 mb-8">
                            <div className="bg-[var(--card-bg-primary)] rounded-lg p-12 text-center">
                                <p className="text-[var(--text-muted)] text-lg">
                                    {connected ? 'Waiting for data…' : 'Connecting to live feed…'}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* TABLE */}
                    {allPoints.length > 0 && viewMode === 'table' && (
                        <div className="ml-8 mr-8 mb-8 flex flex-wrap gap-6">
                            {Object.entries(getDataPointsBySensor()).map(([sensorId, sensorDataPoints]) =>
                                    visibleSensors.has(sensorId) && (
                                        <div key={sensorId} className="bg-[var(--card-bg-primary)] rounded-lg p-6 shrink-0" style={{ minWidth: 'fit-content' }}>
                                            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">
                                                {device.sensors.find(s => s.id === sensorId)?.name ?? sensorId}
                                            </h3>
                                            <div className="overflow-x-auto">
                                                <table className="whitespace-nowrap">
                                                    <thead>
                                                    <tr className="border-b border-[var(--border-secondary)]">
                                                        <th className="text-left py-3 px-4 font-semibold text-[var(--text-muted)] text-sm">Timestamp</th>
                                                        <th className="text-left py-3 px-4 font-semibold text-[var(--text-muted)] text-sm">Value{getSensorUnit(sensorId) ? ` (${getSensorUnit(sensorId)!.symbol})` : ""}</th>
                                                    </tr>
                                                    </thead>
                                                    <tbody>
                                                    {sensorDataPoints.map((point, i) => (
                                                        <tr key={i} className="border-b border-[var(--border-secondary)] hover:bg-[var(--card-bg-secondary)] transition-colors">
                                                            <td className="py-3 px-4 text-[var(--text-primary-dark)] text-sm">{new Date(point.timestamp).toLocaleString()}</td>
                                                            <td className="py-3 px-4 text-[var(--text-primary-dark)] text-sm font-medium">{point.value}</td>
                                                        </tr>
                                                    ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                            <p className="mt-3 text-[var(--text-muted)] text-xs">
                                                {sensorDataPoints.length} point{sensorDataPoints.length !== 1 ? 's' : ''}
                                            </p>
                                        </div>
                                    )
                            )}
                        </div>
                    )}

                    {/* GRAPH — one per sensor */}
                    {allPoints.length > 0 && viewMode === 'graph' && (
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
                                                    {/* FIX: use numeric timestamp as dataKey so labelFormatter works */}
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
                    )}

                    {/* COMBINED */}
                    {allPoints.length > 0 && viewMode === 'combined' && (
                        <div className="bg-[var(--card-bg-primary)] rounded-lg p-6">
                            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">All Sensors</h3>
                            <ResponsiveContainer width="100%" height={400}>
                                <LineChart data={getCombinedGraphData()}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    {/* FIX: use numeric timestamp as dataKey so labelFormatter works */}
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
                                                    stroke={graphColorVar(index)}
                                                    strokeWidth={2}
                                                    dot={false}
                                                />
                                            )
                                    )}
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}