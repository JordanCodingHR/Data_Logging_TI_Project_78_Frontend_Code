/**
 * Favourite Groups Page
 *
 * Placeholder for viewing groups the user has marked as favourite.
 * When implemented this should list favourite groups and allow quick
 * access and management (add/remove favourites).
 */

"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function FavouriteGroupsPage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();

  /**
   * Redirect unauthenticated users to login
   */
  useEffect(() => {
    if (!loading && !session) {
      router.replace("/auth/login");
    }
  }, [session, loading, router]);

  if (loading) {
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
            Favourite Groups
          </h1>
        </div>

        {/* Placeholder Content */}
        <div className="ml-8 mt-8 mr-8 mb-4 bg-(--card-bg-primary) rounded-lg p-6">
          <div className="text-center">
            <p className="text-(--text-muted-dark) text-lg mb-4">
              Favourite groups feature coming soon...
            </p>
            {/* TODO: Implement favourite groups functionality
              - Display groups marked as favourite
              - Allow users to add/remove groups from favourites
              - Show quick access to frequently used groups
            */}
          </div>
        </div>
      </div>
    </div>
  );
}

