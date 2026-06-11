"use client";

/**
 * AuthForm Component
 *
 * A flexible, reusable authentication form component that supports both
 * login and registration modes. The form includes:
 * - Email and password input fields
 * - Username field (for registration only)
 * - Password confirmation field (for registration only)
 * - Password visibility toggle for login mode
 * - Form validation and error handling
 * - Loading state during submission
 *
 * The component is fully controlled by the parent through the onSubmit callback,
 * allowing flexible backend integration.
 */

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";

/**
 * Values submitted from the authentication form
 */
export type AuthFormValues = {
  email: string;
  password: string;
  username?: string; // Optional, only used in register mode
};

/**
 * Authentication mode type
 */
type AuthMode = "login" | "register";

/**
 * Props for the AuthForm component
 */
type AuthFormProps = {
  /** The authentication mode: "login" or "register" */
  mode: AuthMode;
  /**
   * Callback function called when form is submitted.
   * Should return null if successful, or an error message string if failed.
   * The form will display the error message to the user.
   */
  onSubmit: (values: AuthFormValues) => Promise<string | null>;
};

/**
 * Reusable PasswordInput Component
 *
 * An input field specifically for password entry with optional visibility toggle.
 * In login mode, shows an eye icon to toggle between showing/hiding the password.
 *
 * Features:
 * - Show/hide password toggle (optional)
 * - Proper autocomplete attributes for password managers
 * - Styled consistently with other form inputs
 * - Labels and placeholder support
 */
const PasswordInput = ({
  value,
  onChange,
  placeholder,
  showEyeIcon = false,
  showPassword,
  onTogglePassword,
  label,
  autoComplete
}: {
  value: string;
  /** Callback when password input changes */
  onChange: (value: string) => void;
  placeholder: string;
  /** Whether to show the eye icon for toggling password visibility */
  showEyeIcon?: boolean;
  /** Current state of password visibility */
  showPassword: boolean;
  /** Callback when eye icon is clicked to toggle visibility */
  onTogglePassword: () => void;
  /** Label text displayed above the input */
  label: string;
  /** HTML autocomplete attribute for password managers */
  autoComplete: string;
}) => (
  <label className="block">
    {/* Label text */}
    <span className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">{label}</span>
    <div className="relative">
      {/* Password input - Type changes based on visibility toggle */}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        type={showEyeIcon && showPassword ? "text" : "password"}
        required
        className="w-full rounded-lg border border-[var(--border-primary)] px-3 py-2 pr-10 text-[var(--text-primary)] outline-none ring-0 placeholder:text-[var(--text-muted)] focus:border-[var(--input-border-focus)] dark:border-[var(--border-primary-dark)] dark:bg-[var(--input-bg-dark)] dark:text-[var(--text-primary-dark)]"
        placeholder={placeholder}
        autoComplete={autoComplete}
      />
      {/* Eye icon toggle - Only shown if showEyeIcon is true */}
      {showEyeIcon && (
        <button
          type="button"
          onClick={onTogglePassword}
          className="absolute inset-y-0 right-0 pr-3 flex items-center text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
        >
          {/* Hide eye icon - shown when password is visible */}
          {showPassword ? (
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
            </svg>
          ) : (
            /* Show eye icon - shown when password is hidden */
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          )}
        </button>
      )}
    </div>
  </label>
);

/**
 * Main AuthForm Component
 *
 * Renders an authentication form with fields and validation logic.
 * Adapts its layout and behavior based on the mode (login vs register).
 *
 * @param props - AuthFormProps containing mode and onSubmit callback
 * @returns JSX element for the authentication form
 */
export default function AuthForm({ mode, onSubmit }: AuthFormProps) {
  // Determine if we're in register mode
  const isRegister = mode === "register";

  // Form field states
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Error handling and submission state
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * Dynamically set button label based on auth mode
   * Memoized to prevent unnecessary recalculations
   */
  const label = useMemo(() => (isRegister ? "Create account" : "Sign in"), [isRegister]);

  /**
   * Handle form submission with validation
   *
   * Validates that passwords match in register mode,
   * then calls the parent's onSubmit callback with form values.
   * Displays any returned error message to the user.
   *
   * @param event - The form submit event
   */
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    // Client-side validation: Check password confirmation in register mode
    if (isRegister && password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setIsSubmitting(true);
    // Use the provided submit handler passed as `onSubmit` by the parent.
    // Callers were updated to pass `onSubmit` instead of legacy names.
    const submitHandler = onSubmit;
    if (typeof submitHandler !== "function") {
      setError("No submit handler provided");
      setIsSubmitting(false);
      return;
    }

    // Call parent component's submit handler with normalized form values
    const message = await submitHandler({
      email: email.trim().toLowerCase(),
      password,
      ...(isRegister && { username }),
    });
    setError(message); // Display any error returned from the callback
    setIsSubmitting(false);
  }

  return (
    // Form container card
    <div className="mx-auto w-full max-w-md rounded-2xl border border-[var(--border-primary)] bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-[var(--card-bg-dark)]">
      {/* Form title changes based on mode */}
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">{label}</h1>
      {/* Descriptive subtitle */}
      <p className="mt-2 text-sm text-[var(--text-tertiary)]">
        {isRegister ? "Register to access your dashboard." : "Sign in to continue to your dashboard."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Email input */}
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Email</span>
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            required
            className="w-full rounded-lg border border-[var(--border-primary)] px-3 py-2 text-[var(--text-primary)] outline-none ring-0 placeholder:text-[var(--text-muted)] focus:border-[var(--input-border-focus)] dark:border-[var(--border-primary-dark)] dark:bg-[var(--input-bg-dark)] dark:text-[var(--text-primary-dark)]"
            placeholder="you@example.com"
            autoComplete="email"
          />
        </label>

        {/* Username input - Only shown in register mode */}
        {isRegister && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Username</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              type="text"
              required
              className="w-full rounded-lg border border-[var(--border-primary)] px-3 py-2 text-[var(--text-primary)] outline-none ring-0 placeholder:text-[var(--text-muted)] focus:border-[var(--input-border-focus)] dark:border-[var(--border-primary-dark)] dark:bg-[var(--input-bg-dark)] dark:text-[var(--text-primary-dark)]"
              placeholder="Your username"
              autoComplete="username"
            />
          </label>
        )}

        {/* Password input with visibility toggle (only in login mode) */}
        <PasswordInput
          value={password}
          onChange={setPassword}
          placeholder="••••••••"
          showEyeIcon={!isRegister}
          showPassword={showPassword}
          onTogglePassword={() => setShowPassword(!showPassword)}
          label="Password"
          autoComplete={isRegister ? "new-password" : "current-password"}
        />

        {/* Confirm password input - Only shown in register mode */}
        {isRegister && (
          <PasswordInput
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="••••••••"
            showEyeIcon={false}
            showPassword={false}
            onTogglePassword={() => {}}
            label="Confirm Password"
            autoComplete="new-password"
          />
        )}

        {/* Error message display */}
        {error && <p className="text-sm text-[var(--text-error)]">{error}</p>}

        {/* Submit button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-[var(--btn-primary-bg)] px-4 py-2 font-medium text-[var(--btn-primary-text)] transition hover:bg-[var(--btn-primary-bg-hover)] dark:bg-[var(--btn-primary-bg-dark)] dark:text-[var(--btn-primary-text-dark)] dark:hover:bg-[var(--btn-primary-bg-hover-dark)]"
        >
          {isSubmitting ? "Please wait..." : label}
        </button>
      </form>

      {/* Link to toggle between login and register modes */}
      <p className="mt-4 text-sm text-[var(--text-tertiary)]">
        {/* Toggle between login and register links */}
        {isRegister ? "Already have an account?" : "Need an account?"}{" "}
        <Link
          href={isRegister ? "/auth/login" : "/auth/register"}
          className="font-medium text-[var(--text-primary)] hover:underline dark:text-[var(--text-primary-dark)]"
        >
          {isRegister ? "Sign in" : "Register"}
        </Link>
      </p>
    </div>
  );
}
