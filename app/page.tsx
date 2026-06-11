"use client";

// Home Page - Main entry point, shows login if not authenticated, dashboard if authenticated
// Features: Authentication check, device listing, side menu navigation

import { loginUser } from "@/lib/auth";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter } from "next/navigation";
import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import AuthForm, {AuthFormValues} from "@/components/auth/AuthForm";


export default function HomePage() {
  const router = useRouter();
  const { session, loading, handleLogout } = useSessionUser();

  // Handle login
  async function handleLogin(values: AuthFormValues): Promise<string | null> {
    try {
      await loginUser(values.email, values.password);
      // No need to manually set session - useSessionUser hook will handle it
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Unable to sign in.";
    }
  }

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!session) {
    return (
      <section className="flex flex-1 items-center justify-center bg-(--page-bg) px-4 py-16">
        <AuthForm mode="login" onSubmit={handleLogin} />
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-(--page-bg) flex">
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold text-(--text-primary)">
            Homepage
          </h1>
        </div>

        {/* Main Dashboard Buttons */}
        <div className="ml-8 mt-8 mr-8 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Favourite Groups Button */}
            <button
              onClick={() => router.push("/groups/favourites")}
              className="bg-(--card-bg-primary) hover:bg-(--card-bg-secondary) rounded-lg p-6 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="text-4xl">⭐</div>
                <div>
                  <h3 className="text-xl font-semibold text-(--text-primary-dark)">Favourite Groups</h3>
                  <p className="text-(--text-muted-dark) text-sm mt-1">View your favourite device groups</p>
                </div>
              </div>
            </button>

            {/* Favourite Devices Button */}
            <button
              onClick={() => router.push("/devices/favourites")}
              className="bg-(--card-bg-primary) hover:bg-(--card-bg-secondary) rounded-lg p-6 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="text-4xl">⭐</div>
                <div>
                  <h3 className="text-xl font-semibold text-(--text-primary-dark)">Favourite Devices</h3>
                  <p className="text-(--text-muted-dark) text-sm mt-1">View your favourite devices</p>
                </div>
              </div>
            </button>

            {/* Saved Measurements (Data Slices) Button */}
            <button
              onClick={() => router.push("/measurements")}
              className="bg-(--card-bg-primary) hover:bg-(--card-bg-secondary) rounded-lg p-6 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="text-4xl">📊</div>
                <div>
                  <h3 className="text-xl font-semibold text-(--text-primary-dark)">Saved Measurements</h3>
                  <p className="text-(--text-muted-dark) text-sm mt-1">View your saved data slices and measurements</p>
                </div>
              </div>
            </button>

            {/* All Groups Button */}
            <button
              onClick={() => router.push("/groups")}
              className="bg-(--card-bg-primary) hover:bg-(--card-bg-secondary) rounded-lg p-6 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="text-4xl">📁</div>
                <div>
                  <h3 className="text-xl font-semibold text-(--text-primary-dark)">All Groups</h3>
                  <p className="text-(--text-muted-dark) text-sm mt-1">Browse and search all device groups</p>
                </div>
              </div>
            </button>

            {/* All Devices Button */}
            <button
              onClick={() => router.push("/devices")}
              className="bg-(--card-bg-primary) hover:bg-(--card-bg-secondary) rounded-lg p-6 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="text-4xl">🔌</div>
                <div>
                  <h3 className="text-xl font-semibold text-(--text-primary-dark)">All Devices</h3>
                  <p className="text-(--text-muted-dark) text-sm mt-1">View and search all available devices</p>
                </div>
              </div>
            </button>

            {/* View Account Button */}
            <button
              onClick={() => router.push("/auth/account")}
              className="bg-(--card-bg-primary) hover:bg-(--card-bg-secondary) rounded-lg p-6 transition-colors text-left"
            >
              <div className="flex items-center gap-4">
                <div className="text-4xl">👤</div>
                <div>
                  <h3 className="text-xl font-semibold text-(--text-primary-dark)">View Account</h3>
                  <p className="text-(--text-muted-dark) text-sm mt-1">Manage your account settings</p>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
