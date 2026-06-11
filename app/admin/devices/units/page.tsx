/**
 * Units Management Page (Admin)
 *
 * Lists measurement units available in the system and provides a simple
 * management surface for administrators and developers. The page mirrors
 * the layout and interaction patterns used across other admin pages so it
 * feels familiar to contributors.
 *
 * Behaviour summary:
 * - Fetches the list of units from `apiRoutes.data.unitGet` when an
 *   authorized session is available
 * - Displays units in a compact, responsive grid (up to 4 columns on
 *   wide screens) so many units fit side-by-side when zoomed out
 * - Supports client-side search by unit id, name or symbol
 * - Provides a form to add a new unit via `apiRoutes.data.unitAdd` with
 *   optimistic update and basic error handling
 * - Page requires device-management permission (developers/admins)
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";
import { canManageDevices } from "@/lib/auth";

/**
 * Unit data type
 * Represents a measurement unit with a short symbol (e.g. °C, V) used by sensors
 */
interface Unit {
  id: number;
  name: string;
  symbol: string;
}

export default function UnitsAdminPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();

  const [units, setUnits] = useState<Unit[]>([]);
  const [filteredUnits, setFilteredUnits] = useState<Unit[]>([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Add unit form state
  const [newName, setNewName] = useState("");
  const [newSymbol, setNewSymbol] = useState("");
  const [addLoading, setAddLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch units when session is ready and user is authorized
  // This effect loads the units list once the client-side session is available
  // and the current user has device-management permissions. Errors are
  // logged and the UI will show an empty list on failure.
  useEffect(() => {
	// If there's no session or the user lacks device-management
	// permissions, ensure we stop the fetch loading state so the
	// redirect effect (below) can run and send the user back to
	// the homepage. Previously this returned early and left
	// `fetchLoading` true which caused an infinite spinner for
	// unauthorized users.
	if (!session || !canManageDevices(session)) {
	  setFetchLoading(false);
	  return;
	}

	async function fetchUnits() {
	  // Request the backend list of measurement units. The backend may
	  // return either { units: [...] } or { data: [...] } so we handle both.
	  setFetchLoading(true);
	  try {
		const res = await fetch(apiRoutes.data.unitGet, {
		  credentials: "include",
		  headers: { "Content-Type": "application/json" },
		});

		if (!res.ok) {
		  console.error("Failed to fetch units", res.status);
		  setUnits([]);
		  return;
		}

		const payload = await res.json();
		// backend may return { units: [...] } or { data: [...] }
		const list: Unit[] = payload.units ?? payload.data ?? [];
		setUnits(list);
	  } catch (err) {
		console.error("Error fetching units:", err);
		setUnits([]);
	  } finally {
		setFetchLoading(false);
	  }
	}

	fetchUnits();
  }, [session]);

  // Filter units client-side by id, name or symbol
  // Keeps the filtering logic local so search updates are instant while the
  // dataset is small. If the dataset grows large we could move this server-side.
  useEffect(() => {
	const q = searchQuery.trim().toLowerCase();
	if (!q) {
	  setFilteredUnits(units);
	  return;
	}

	setFilteredUnits(
	  units.filter((u) =>
		(u.name || "").toLowerCase().includes(q) ||
		(u.symbol || "").toLowerCase().includes(q) ||
		String(u.id).toLowerCase().includes(q)
	  )
	);
  }, [units, searchQuery]);

  // Redirect unauthorized users away
  // After the initial fetch completes we ensure only authorized users can
  // remain on this page. Unauthorized users are sent back to the homepage.
  useEffect(() => {
	if (!loading && !fetchLoading && (!session || !canManageDevices(session))) {
	  router.replace("/");
	}
  }, [session, loading, fetchLoading, router]);

  if (loading || fetchLoading) return <LoadingSpinner />;
  if (!session || !canManageDevices(session)) return null;

  /**
   * Handle adding a new unit
   * - Validates input locally
   * - POSTs to the unitAdd route
   * - Performs an optimistic update if the backend returns the created unit
   * - Falls back to refetching the list if the backend does not return the new unit
   */
  async function handleAddUnit(e?: React.FormEvent) {
	e?.preventDefault();
	setErrorMessage(null);

	const name = newName.trim();
	const symbol = newSymbol.trim();
	if (!name || !symbol) {
	  setErrorMessage("Please provide both name and symbol.");
	  return;
	}

	setAddLoading(true);
	try {
	  const res = await fetch(apiRoutes.data.unitAdd, {
		method: "POST",
		credentials: "include",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ name, symbol }),
	  });

	  if (!res.ok) {
		const payload = await res.json().catch(() => null);
		const msg = payload && (payload.error || payload.message) ? (payload.error || payload.message) : `Server returned ${res.status}`;
		setErrorMessage(msg);
		return;
	  }

	  const payload = await res.json().catch(() => null);
	  // optimistic update: backend may return created unit
	  const created: Unit | null = payload?.unit ?? payload?.data ?? null;
	  if (created) {
		setUnits((prev) => [created, ...prev]);
	  } else {
		// If backend does not return the unit, refetch the list
		try {
		  const refetch = await fetch(apiRoutes.data.unitGet, { credentials: "include", headers: { "Content-Type": "application/json" } });
		  if (refetch.ok) {
			const pl = await refetch.json();
			setUnits(pl.units ?? pl.data ?? []);
		  }
		} catch (err) {
		  console.warn("Failed to refetch units after add", err);
		}
	  }

	  setNewName("");
	  setNewSymbol("");
	} catch (err) {
	  console.error("Error adding unit:", err);
	  setErrorMessage("Failed to add unit. Please try again.");
	} finally {
	  setAddLoading(false);
	}
  }

  return (
	<div className="min-h-screen bg-(--page-bg) flex">
	  <SideMenu onLogout={handleLogout} session={session} />

	  <div className="flex-1 px-12">
		<div className="pt-8 pl-8">
		  <h1 className="text-3xl font-semibold text-(--text-primary)">Units</h1>
		</div>

		<div className="mt-8 ml-8 mr-8 mb-6">
		  <div className="bg-(--card-bg-primary) rounded-lg p-6">
			<div className="grid grid-cols-2 gap-6">
			  <div>
				<label className="block text-(--text-secondary-dark) text-sm font-medium mb-2">Search units by name, symbol or id</label>
				<input
				  type="text"
				  placeholder="Search..."
				  value={searchQuery}
				  onChange={(e) => setSearchQuery(e.target.value)}
				  className="w-full px-4 py-2 bg-(--input-bg) border border-(--input-border) rounded-md text-(--text-primary-dark) placeholder-(--text-muted) focus:outline-none focus:ring-2"
				  style={{ "--tw-ring-color": "var(--focus-ring)" } as React.CSSProperties}
				/>
				<p className="text-(--text-muted-dark) text-sm mt-2">Found {filteredUnits.length} unit{filteredUnits.length !== 1 ? "s" : ""}</p>
			  </div>

			  <form onSubmit={handleAddUnit} className="bg-(--card-bg-secondary) rounded-lg p-4">
				<h3 className="text-(--text-primary-dark) font-medium mb-3">Add Unit</h3>
				{errorMessage && <p className="text-red-500 text-sm mb-2">{errorMessage}</p>}
				<div className="mb-3">
				  <label className="block text-(--text-secondary-dark) text-sm mb-1">Name</label>
				  <input value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full px-3 py-2 bg-(--input-bg) border border-(--input-border) rounded-md" />
				</div>
				<div className="mb-3">
				  <label className="block text-(--text-secondary-dark) text-sm mb-1">Symbol</label>
				  <input value={newSymbol} onChange={(e) => setNewSymbol(e.target.value)} className="w-full px-3 py-2 bg-(--input-bg) border border-(--input-border) rounded-md" />
				</div>
				<div className="flex gap-2">
				  <button disabled={addLoading} type="submit" className="px-4 py-2 bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white font-medium rounded-lg transition-colors">
					{addLoading ? "Adding..." : "Add Unit"}
				  </button>
				  <button type="button" onClick={() => { setNewName(""); setNewSymbol(""); setErrorMessage(null); }} className="px-4 py-2 bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text) font-medium rounded-lg">
					Reset
				  </button>
				</div>
			  </form>
			</div>
		  </div>
		</div>

		<div className="ml-8 mr-8 mb-8">
		  <div className="bg-(--card-bg-primary) rounded-lg p-4">
			{filteredUnits.length === 0 ? (
			  <div className="text-center py-12">
				<p className="text-(--text-muted-dark) text-lg">{units.length === 0 ? "No units available" : "No units match your search"}</p>
			  </div>
			) : (
			  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
				{filteredUnits.map((u) => (
				  <div key={u.id} className="bg-(--card-bg-secondary) rounded-lg p-4 flex flex-col justify-between">
					<div className="min-w-0">
					  <h3 className="text-(--text-primary-dark) font-medium text-lg truncate">{u.name}</h3>
                        <p className="text-(--text-muted) text-sm truncate">Symbol: {u.symbol}</p>
					</div>
					<div className="mt-3 flex items-center justify-between gap-2">
					  <p className="text-(--text-muted) text-sm">ID: {u.id}</p>
					  <div className="flex gap-2">
						<button onClick={() => { navigator.clipboard?.writeText(String(u.id)); }} className="px-3 py-1.5 bg-(--btn-primary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text) rounded-lg text-sm">Copy ID</button>
					  </div>
					</div>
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


