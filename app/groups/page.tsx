/**
 * All Groups Page
 *
 * Lists groups available to the current user and provides search,
 * filtering and navigation actions. The component documents the main
 * effects and handlers so contributors can quickly understand how the
 * list is loaded and how UI interactions work.
 *
 * Behavior summary:
 * - Fetches groups when session is available and when the creator
 *   filter changes
 * - Supports searching by group id or name
 * - Allows expanding group rows to view details
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRoutes } from "@/lib/apiRoutes";

interface Group {
  id: string;
  name: string;
  description?: string;
  creator_id: string;
  created_at: string;
}

export default function AllGroupsPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();
  const [groups, setGroups] = useState<Group[]>([]);
  const [filteredGroups, setFilteredGroups] = useState<Group[]>([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [creatorFilter, setCreatorFilter] = useState<"all" | "own" | "dev" | "user">("all");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [favoritedGroups, setFavoritedGroups] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!loading && !session) {
      router.replace("/auth/login");
    }
  }, [session, loading, router]);

  /**
   * Fetch groups when the creator filter changes
   *
   * Selects the appropriate API endpoint based on `creatorFilter` and
   * populates `groups`. Uses an `active` flag to avoid updating state
   * after the component unmounts.
   */
  useEffect(() => {
    if (!session) return;

    let active = true;
    const fetchGroups = async () => {
      setFetchLoading(true);
      try {
        let url = apiRoutes.group.all;
        if (creatorFilter === "own"){
          url = apiRoutes.group.own;
        } else if (creatorFilter === "dev"){
          url = apiRoutes.group.dev;
        } else if (creatorFilter === "user") {
          url = apiRoutes.group.user;
        }
        const res = await fetch(url, {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

        if (!active) return;

        if (!res.ok) {
          throw new Error(`Failed to fetch groups (${res.status})`);
        }

        const payload = await res.json();
        // API response format: { status: "success", data: [...] }
        const list = payload.data || [];
        setGroups(list);
      } catch (error) {
        console.error("Error fetching groups:", error);
        setGroups([]);
      } finally {
        if (active) setFetchLoading(false);
      }
    };

    fetchGroups();

    return () => {
      active = false;
    };
  }, [creatorFilter, session]);

  /**
   * Apply client-side filtering
   *
   * Filters the loaded groups by id or name when `searchQuery` is
   * provided. Keeps the logic simple and synchronous so the UI updates
   * immediately as the user types.
   */
  useEffect(() => {
    let filtered = groups;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (group) =>
          group.id.toLowerCase().includes(query) ||
          group.name.toLowerCase().includes(query)
      );
    }

    setFilteredGroups(filtered);
  }, [groups, searchQuery]);

  /**
   * Toggle whether a group's details are expanded
   *
   * Maintains `expandedGroups` as a Set for O(1) membership checks and
   * stable add/remove semantics.
   */
  const toggleGroupExpansion = (groupId: string) => {
    const newExpanded = new Set(expandedGroups);
    if (newExpanded.has(groupId)) {
      newExpanded.delete(groupId);
    } else {
      newExpanded.add(groupId);
    }
    setExpandedGroups(newExpanded);
  };

  /**
   * Toggle group's favorite status (client-side)
   *
   */
  const toggleFavorite = (groupId: string) => {
    // TODO: Implement backend call to favorite/unfavorite group
    setFavoritedGroups((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(groupId)) {
        newSet.delete(groupId);
      } else {
        newSet.add(groupId);
      }
      return newSet;
    });
  };

  /**
   * Redirect unauthenticated users to the login page
   *
   * Performed in an effect to avoid changing route during render phase.
   */
  useEffect(() => {
    if (!loading && !session) {
      router.replace("/auth/login");
    }
  }, [session, loading, router]);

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
        <div className="pt-8 pl-8 flex items-center justify-between">
          <h1 className="text-3xl font-semibold text-(--text-primary)">
            All Groups
          </h1>
        </div>

        {/* Search and Filter Section */}
        <div className="mt-8 ml-8 mr-8 mb-6">
          <div className="bg-(--card-bg-primary) rounded-lg p-6 flex items-center justify-between">
            <div className="w-full max-w-3xl">
              <div className="space-y-4">
                {/* Search Input */}
                <div>
                  <label className="block text-(--text-secondary-dark) text-sm font-medium mb-2">
                    Search by Group ID or Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter group ID or name..."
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
                          ? "text-white"
                          : "bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text)"
                      }`}
                      style={creatorFilter === "all" ? { backgroundColor: "var(--btn-success-bg)" } : {}}
                    >
                      All Groups
                    </button>
                    <button
                        onClick={() => setCreatorFilter("dev")}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                            creatorFilter === "dev"
                                ? "text-white"
                                : "bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text)"
                        }`}
                        style={creatorFilter === "dev" ? { backgroundColor: "var(--btn-success-bg)" } : {}}
                    >
                      Dev Groups
                    </button>
                    <button
                        onClick={() => setCreatorFilter("user")}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                            creatorFilter === "user"
                                ? "text-white"
                                : "bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text)"
                        }`}
                        style={creatorFilter === "user" ? { backgroundColor: "var(--btn-success-bg)" } : {}}
                    >
                      User Groups
                    </button>
                    <button
                      onClick={() => setCreatorFilter("own")}
                      className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                        creatorFilter === "own"
                          ? "text-white"
                          : "bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text)"
                      }`}
                      style={creatorFilter === "own" ? { backgroundColor: "var(--btn-success-bg)" } : {}}
                    >
                      Own
                    </button>
                  </div>
                </div>

                {/* Results Count */}
                <p className="text-(--text-muted-dark) text-sm">
                  Found {filteredGroups.length} group{filteredGroups.length !== 1 ? "s" : ""}
                </p>
              </div>
            </div>

            {/* Create Group button moved to the right side of the box */}
            <div className="ml-6 flex-shrink-0">
                <button
                  onClick={() => router.push("/groups/create")}
                  className="px-6 py-2 bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white font-medium rounded-lg transition-colors"
                >
                  Create Group
                </button>
            </div>
          </div>
        </div>

        {/* Groups List */}
        <div className="ml-8 mr-8 mb-8">
          <div className="bg-(--card-bg-primary) rounded-lg p-4">
            {filteredGroups.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-(--text-muted-dark) text-lg">
                  {groups.length === 0
                    ? "No groups available"
                    : "No groups match your search"}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredGroups.map((group) => (
                  <div
                    key={group.id}
                    className="bg-(--card-bg-secondary) rounded-lg overflow-hidden"
                  >
                    {/* Group Header */}
                    <div
                      className="flex items-center gap-4 p-4 cursor-pointer hover:bg-(--btn-secondary-bg-hover) transition-colors"
                      onClick={() => toggleGroupExpansion(group.id)}
                    >
                      <div className="flex items-center gap-4 flex-1">
                        <div
                          className={`transform transition-transform ${
                            expandedGroups.has(group.id) ? "rotate-90" : ""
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
                            {group.name}
                          </h3>
                          <p className="text-(--text-muted) text-sm">
                            {group.description || `ID: ${group.id}`}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(group.id);
                        }}
                        className="p-2 hover:bg-(--btn-secondary-bg-hover) rounded-lg transition-colors"
                      >
                        <svg
                          className="w-6 h-6"
                          fill={favoritedGroups.has(group.id) ? "currentColor" : "none"}
                          stroke="currentColor"
                          style={{ color: favoritedGroups.has(group.id) ? "var(--star-filled)" : "var(--star-empty)" }}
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
                          router.push(`/groups/${group.id}`);
                        }}
                        className="px-4 py-2 bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white font-medium rounded-lg transition-colors"
                      >
                        View Details
                      </button>
                    </div>

                    {/* Group Details (Expandable) */}
                    {expandedGroups.has(group.id) && (
                      <div className="border-t border-(--border-secondary) bg-(--card-bg-tertiary) p-4">
                        <div className="space-y-3">
                          <div>
                            <p className="text-(--text-muted) text-sm font-medium">
                              ID:
                            </p>
                            <p className="text-(--text-primary-dark)">
                              {group.id}
                            </p>
                          </div>
                          <div>
                            <p className="text-(--text-muted) text-sm font-medium">
                              Created:
                            </p>
                            <p className="text-(--text-primary-dark)">
                              {new Date(group.created_at).toLocaleString()}
                            </p>
                          </div>
                          {group.description && (
                            <div>
                              <p className="text-(--text-muted) text-sm font-medium">
                                Description:
                              </p>
                              <p className="text-(--text-primary-dark)">
                                {group.description}
                              </p>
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

