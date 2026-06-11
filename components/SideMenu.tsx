"use client";

/**
 * SideMenu Component
 *
 * A responsive, collapsible navigation sidebar that provides quick access to
 * different sections of the application. The menu collapses to 30px when closed
 * and expands to 400px when open, with smooth animations.
 *
 * Features:
 * - Collapsible design with smooth width transitions
 * - Role-based menu item visibility (admin, developer, regular user)
 * - Navigation to major sections: Home, Devices, Groups, Measurements
 * - Admin/Developer management panels
 * - Logout functionality
 * - Uses CSS custom properties for theming
 *
 */

import { useRouter, usePathname } from "next/navigation";
import React, { useState } from "react";
import {SessionUser, canManageDevices, isAdmin, isDeveloper} from "@/lib/auth";

/**
 * Props for the SideMenu component
 */
interface SideMenuProps {
  /** Callback function triggered when user clicks logout button */
  onLogout: () => Promise<void>;
  /** Current authenticated user session data */
  session?: SessionUser | null;
}

/**
 * Main SideMenu component that renders a collapsible navigation sidebar
 *
 * The menu shows a small dot indicator when collapsed. On click, it expands
 * to show full navigation with different sections based on user permissions.
 *
 * @param props - SideMenuProps containing onLogout callback and user session
 * @returns JSX element for the collapsible sidebar menu
 */
export default function SideMenu({ onLogout, session }: SideMenuProps) {
  // Next.js hooks for navigation and current pathname
  const router = useRouter();
  const pathname = usePathname();

  // Check if user is currently on the homepage to conditionally show homepage button
  const isHomepage = pathname === "/";

  // State to track if menu is expanded or collapsed
  const [isExpanded, setIsExpanded] = useState(false);

  /**
   * Toggles the expand/collapse state of the menu
   */
  const toggleMenu = () => {
    setIsExpanded(!isExpanded);
  };

  return (
    // Main container: fixed sidebar that expands/collapses with smooth animation
    <div className={`fixed left-0 top-0 h-full bg-[var(--sidemenu-bg)] flex items-center justify-center cursor-pointer z-10 transition-all duration-300 ease-in-out overflow-hidden ${isExpanded ? 'w-[400px]' : 'w-[30px]'}`} onClick={!isExpanded ? toggleMenu : undefined}>
      {/* Inner wrapper maintains full width for content, allowing overflow to be hidden */}
      <div className="w-[400px] h-full flex flex-col">
        {/* Menu Toggle Indicator - Shows when menu is collapsed */}
        {/* Three stacked dots act as a visual affordance for expandable menu */}
        <div className={`absolute left-2 top-1/2 transform -translate-y-1/2 transition-opacity duration-300 ${isExpanded ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <div
            className="flex flex-col space-y-1 cursor-pointer"
            onClick={toggleMenu}
          >
            {/* Dot indicators (three stacked circles) */}
            <div className="w-1 h-1 bg-[var(--text-muted)] rounded-full"></div>
            <div className="w-1 h-1 bg-[var(--text-muted)] rounded-full"></div>
            <div className="w-1 h-1 bg-[var(--text-muted)] rounded-full"></div>
          </div>
        </div>

        {/* Menu Content - Visible when menu is expanded */}
        {/* Applies fade in/out animation with slight delay for smooth UX */}
        <div className={`flex-1 p-6 transition-opacity duration-300 delay-150 ${isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
          {/* Menu Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-[var(--text-primary-dark)]">Selection Menu</h2>
            {/* Close button to collapse menu */}
            <button
              onClick={toggleMenu}
              className="text-[var(--text-muted)] hover:text-[var(--text-muted-dark)] transition-colors"
            >
              ✕
            </button>
          </div>

          <div className="space-y-3">
            {/* Homepage button - Only shown when not on homepage */}
            {!isHomepage && (
              <button
                type="button"
                onClick={() => {
                  router.push("/");
                  setIsExpanded(false);
                }}
                className="w-full text-left px-6 py-2 rounded-lg bg-[var(--sidemenu-btn)] hover:bg-[var(--sidemenu-btn-hover)] text-[var(--btn-secondary-text)] transition-colors"              >
                Homepage
              </button>
            )}

            {/* Account & Measurements Section */}
            <button
                onClick={() => router.push("/auth/account")}
                className="w-full text-left px-6 py-2 rounded-lg bg-[var(--sidemenu-btn)] hover:bg-[var(--sidemenu-btn-hover)] text-[var(--btn-secondary-text)] transition-colors"              >
              View Account
            </button>
            <button
                onClick={() => router.push("/measurements")}
                className="w-full text-left px-6 py-2 rounded-lg bg-[var(--sidemenu-btn)] hover:bg-[var(--sidemenu-btn-hover)] text-[var(--btn-secondary-text)] transition-colors"              >
              Saved Measurements
            </button>


            {/* Groups Section - Navigation to group listings */}
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-[var(--text-muted)] px-4">Groups</h3>
              <button
                type="button"
                onClick={() => {
                  router.push("/groups/favourites");
                  setIsExpanded(false);
                }}
                className="w-full text-left px-6 py-2 rounded-lg bg-[var(--sidemenu-btn)] hover:bg-[var(--sidemenu-btn-hover)] text-[var(--btn-secondary-text)] transition-colors"
              >
                Favourite Groups
              </button>
              <button
                type="button"
                onClick={() => {
                  router.push("/groups");
                  setIsExpanded(false);
                }}
                className="w-full text-left px-6 py-2 rounded-lg bg-[var(--sidemenu-btn)] hover:bg-[var(--sidemenu-btn-hover)] text-[var(--btn-secondary-text)] transition-colors"
              >
                All Groups
              </button>
            </div>

            {/* Devices Section - Navigation to device listings */}
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-[var(--text-muted)] px-4">Devices</h3>
              <button
                type="button"
                onClick={() => {
                  router.push("/devices/favourites");
                  setIsExpanded(false);
                }}
                className="w-full text-left px-6 py-2 rounded-lg bg-[var(--sidemenu-btn)] hover:bg-[var(--sidemenu-btn-hover)] text-[var(--btn-secondary-text)] transition-colors"
              >
                Favourite Devices
              </button>
              <button
                type="button"
                onClick={() => {
                  router.push("/devices");
                  setIsExpanded(false);
                }}
                className="w-full text-left px-6 py-2 rounded-lg bg-[var(--sidemenu-btn)] hover:bg-[var(--sidemenu-btn-hover)] text-[var(--btn-secondary-text)] transition-colors"
              >
                All Devices
              </button>
            </div>

            {/* Management Section - Only visible to admins or users who can manage devices */}
            {/* Uses role-based access control to conditionally render management features */}
            {(isAdmin(session) || canManageDevices(session)) && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-[var(--text-muted)] px-4">Management</h3>
                {/* User Management - Admin only */}
                {isAdmin(session) && (
                  <button
                    type="button"
                    onClick={() => {
                      router.push("/admin/users");
                      setIsExpanded(false);
                    }}
                    className="w-full text-left px-6 py-2 rounded-lg text-white transition-colors"
                    style={{ backgroundColor: "var(--btn-management-bg)" }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--btn-management-bg-hover)"}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-management-bg)"}
                  >
                    User Management
                  </button>
                )}
                {/* Device Management - Developer or Admin */}
                {isDeveloper(session) && (
                  <button
                    type="button"
                    onClick={() => {
                      router.push("/admin/devices");
                      setIsExpanded(false);
                    }}
                    className="w-full text-left px-6 py-2 rounded-lg text-white transition-colors"
                    style={{ backgroundColor: "var(--btn-management-bg)" }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--btn-management-bg-hover)"}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--btn-management-bg)"}
                  >
                    Device Management
                  </button>
                )}
              </div>
            )}


          </div>
        </div>

        {/* Footer Section - Account settings and logout button */}
        {/* Always visible at bottom when menu is expanded */}
        <div className={`p-6 transition-opacity duration-300 delay-150 ${isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
          <div className="space-y-3">
            {/* Logout button - Calls onLogout callback to end user session */}
            <button
              type="button"
              onClick={onLogout}
              className="w-full rounded-lg bg-[var(--btn-primary-bg)] px-4 py-2 font-medium text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-bg-hover)] dark:bg-[var(--btn-primary-bg-dark)] dark:text-[var(--btn-primary-text-dark)] dark:hover:bg-[var(--btn-primary-bg-hover-dark)] transition-colors"
            >
              Log out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
