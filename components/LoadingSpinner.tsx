/**
 * LoadingSpinner Component
 *
 * A reusable, full-page loading indicator that displays a spinning animation
 * with an optional status message.
 *
 * Features:
 * - Animated spinning SVG icon using Tailwind's animate-spin class
 * - Customizable loading message (defaults to "Loading...")
 * - Uses CSS custom properties for theme colors
 * - Centered layout with flex container
 *
 */

"use client";

import {htmlEscapeJsonString} from "next/dist/server/htmlescape";

interface LoadingSpinnerProps {
  /** Optional message to display below the spinner (defaults to "Loading...") */
  message?: string;
}

/**
 * Renders a centered loading spinner with optional message
 *
 * @param props - Component props
 * @returns JSX element containing a spinning icon and loading message
 */
export default function LoadingSpinner({ message = "Loading..." }: LoadingSpinnerProps) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-3" style={{ backgroundColor: "var(--page-bg)" }}>
      {/* Animated spinning SVG icon */}
      <svg className="h-8 w-8 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" style={{ color: "var(--spinner-text)" }}>
        {/* Background circle */}
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        {/* Animated arc */}
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
      {/* Loading message with pulse animation */}
      <p className="text-sm font-medium animate-pulse" style={{ color: "var(--spinner-text)" }}>
        {message}
      </p>
    </section>
  );
}

