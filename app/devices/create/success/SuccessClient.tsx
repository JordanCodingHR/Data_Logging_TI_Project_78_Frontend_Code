"use client";

import SideMenu from "@/components/SideMenu";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useSessionUser } from "@/app/hooks/useSessionUser";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";

export default function SuccessClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session, loading, handleLogout } = useSessionUser();
  const [copied, setCopied] = useState(false);

  // Initialize device ID and token from URL parameters
  const deviceId = searchParams.get("id") || "";
  const token = decodeURIComponent(searchParams.get("token") || "");

  useEffect(() => {
    if (!loading && (!session || (session.role?.name !== "admin" && session.role?.name !== "developer"))) {
      router.replace("/");
    }
  }, [session, loading, router]);

  if (loading) {
    return <LoadingSpinner />;
  }

  if (!session || (session.role?.name !== "admin" && session.role?.name !== "developer")) {
    return null;
  }

  return (
    <div className="min-h-screen bg-(--page-bg) flex">
      <SideMenu onLogout={handleLogout} session={session} />

      <div className="flex-1 px-12">
        <div className="pt-8 pl-8">
          <h1 className="text-3xl font-semibold text-(--text-primary)">
            Device Created Successfully
          </h1>
        </div>

        {/* Success message and token display */}
        <div className="mt-8 mb-4 ml-8 mr-8">
          <div className="bg-(--card-bg-primary) rounded-lg p-6 max-w-2xl">
            {/* Success message */}
            <div className="mb-8">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-(--btn-success-bg) rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h2 className="text-2xl font-semibold text-(--btn-success-bg-hover)">Device Creation Successful</h2>
              </div>
              <p className="text-(--text-muted-dark)">
                Your new device has been created and is ready to use.
              </p>
            </div>

            {/* Device information */}
            <div className="bg-(--card-bg-secondary) rounded-lg p-4 mb-6">
              <div className="space-y-3">
                <div>
                  <label className="block text-(--text-muted) text-sm font-medium mb-1">Device ID:</label>
                  <p className="text-(--text-primary-dark) font-mono text-sm break-all">{deviceId}</p>
                </div>
              </div>
            </div>

            {/* Token section with warning */}
            <div className="bg-(--warning-bg) border border-(--warning-border) rounded-lg p-4 mb-6">
              <h3 className="text-(--warning-text) font-semibold mb-2">⚠️ Important: Token Shown Only Once</h3>
              <p className="text-(--warning-text-secondary) text-sm mb-4">
                This token is displayed only once. Make sure to copy and save it in a secure location. You will not be able to retrieve it later.
              </p>
            </div>

            {/* Token display */}
            <div className="bg-(--card-bg-secondary) rounded-lg p-4 mb-6">
              <label className="block text-(--text-muted) text-sm font-medium mb-2">Device Token:</label>
              <div className="flex gap-3">
                <p className="flex-1 text-(--text-primary-dark) font-mono text-sm break-all bg-(--card-bg-tertiary) rounded p-3">
                  {token}
                </p>
              </div>
            </div>
            {/* Navigation buttons */}
            <div className="flex gap-4">
              <button
                onClick={() => router.push("/admin/devices")}
                className="flex-1 px-6 py-2 bg-(--btn-success-bg) hover:bg-(--btn-success-bg-hover) text-white font-medium rounded-lg transition-colors"
              >
                Back to Device Management
              </button>
              <button
                onClick={() => router.push("/devices/create")}
                className="flex-1 px-6 py-2 bg-(--btn-secondary-bg) hover:bg-(--btn-secondary-bg-hover) text-(--btn-secondary-text) font-medium rounded-lg transition-colors"
              >
                Create Another Device
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

