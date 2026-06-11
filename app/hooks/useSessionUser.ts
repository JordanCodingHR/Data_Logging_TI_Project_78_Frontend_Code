import { useRouter } from "next/navigation";
import { logoutUser, readSessionUser, SessionUser } from "@/lib/auth";
import { useEffect, useState } from "react";

/**
 * Custom hook for managing user session state
 * Handles:
 * - Reading user session from localStorage (no API calls)
 * - Checking authentication status
 * - Providing logout functionality
 * 
 * Note: User data is only fetched via API during login/logout cycles
 *
 * @returns {Object} Object containing:
 *   - session: Current authenticated user or null
 *   - loading: Boolean indicating if session is still loading
 *   - handleLogout: Function to logout user and redirect to login
 */
export function useSessionUser() {
  const router = useRouter();
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Load session from localStorage on component mount (no API calls)
  useEffect(() => {
    // Track if component is still mounted to prevent state updates after unmount
    let active = true;

    function loadSession() {
      try {
        // Read user session from localStorage
        const cachedUser = readSessionUser();
        if (!active) return;

        if (cachedUser) {
          setSession(cachedUser);
        } else {
          // No cached session found, redirect to login
          router.replace("/auth/login");
        }
      } catch (error) {
        if (!active) return;
        // Error reading from localStorage, redirect to login
        console.error("Error loading session:", error);
        router.replace("/auth/login");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSession();

    // Cleanup: set active to false when component unmounts
    return () => {
      active = false;
    };
  }, [router]);

  // Handle user logout - calls API and clears session
  async function handleLogout() {
    await logoutUser();
    router.replace("/auth/login");
  }

  return { session, loading, handleLogout };
}
