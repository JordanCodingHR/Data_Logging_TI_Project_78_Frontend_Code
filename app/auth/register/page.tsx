/**
 * Register Page
 *
 * New user registration entry point.
 * Displays a registration form where users create an account with email, username, and password.
 * Validates password requirements and checks that passwords match.
 * Shows success message with account details on successful registration.
 *
 * Features:
 * - Email, username, and password input
 * - Password confirmation matching
 * - Minimum password length validation (6 characters)
 * - Success message with account ID
 * - Automatic redirect to dashboard after registration
 * - Link to login page for existing users
 */

"use client";

import AuthForm, { AuthFormValues } from "@/components/auth/AuthForm";
import { registerUser } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();

  /**
   * Handle registration form submission with validation
   *
   * Validates password length (minimum 6 characters).
   * Registers new user and returns confirmation with account details.
   * On success, shows alert and redirects to dashboard.
   * On failure, returns error message to display in the form.
   *
   * @param values - Form values containing email, username, and password
   * @returns null if successful, error message string if failed
   */
  async function handleRegister(values: AuthFormValues): Promise<string | null> {
    // Client-side validation: password minimum 6 characters
    if (values.password.length < 6) {
      return "Password must be at least 6 characters.";
    }

    try {
      // Register user and get back user data with ID
      const user = await registerUser(values.email, values.password, values.username);
      // Show success message with account details
      alert(`Account created for email: ${user.email} With ID: ${user.id}`);
      // Redirect to dashboard
      router.push("/");
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Unable to register.";
    }
  }

  return (
    <section className="flex flex-1 items-center justify-center bg-(--page-bg) px-4 py-16">
      {/* Centered registration form */}
      <AuthForm mode="register" onSubmit={handleRegister} />
    </section>
  );
}
