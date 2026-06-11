/**
 * Login Page
 *
 * Authentication entry point for existing users.
 * Displays a login form where users enter email and password.
 * On successful authentication, redirects to the homepage dashboard.
 *
 * Features:
 * - Email and password input
 * - Error handling and display
 * - Automatic redirect to dashboard on success
 * - Link to registration page for new users
 */

"use client";

import AuthForm, { AuthFormValues } from "@/components/auth/AuthForm";
import { loginUser } from "@/lib/auth";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();

  /**
   * Handle login form submission
   *
   * Calls loginUser API with email and password.
   * On success, redirects to dashboard and returns null (no error message).
   * On failure, returns error message to display in the form.
   *
   * @param values - Form values containing email and password
   * @returns null if successful, error message string if failed
   */
  async function handleLogin(values: AuthFormValues): Promise<string | null> {
    try {
      await loginUser(values.email, values.password);
      router.push("/");
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : "Unable to sign in.";
    }
  }

  return (
    <section className="flex flex-1 items-center justify-center bg-(--page-bg) px-4 py-16">
      {/* Centered login form */}
      <AuthForm mode="login" onSubmit={handleLogin} />
    </section>
  );
}
