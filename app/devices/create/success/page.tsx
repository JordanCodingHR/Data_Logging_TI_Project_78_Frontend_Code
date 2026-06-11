/**
 * Device Creation Success Page
 *
 * Displays the newly created device ID and the device token which is
 * shown only once. Provides a copy-to-clipboard action and navigation
 * back to device management or create another device. Only users with
 * admin/developer roles should access this page.
 */

import React, { Suspense } from "react";
import SuccessClient from "./SuccessClient";

export default function CreateDeviceSuccessPage() {
  // Server component: render the client-only UI inside a Suspense boundary
  return (
    <Suspense fallback={<div />}>
      <SuccessClient />
    </Suspense>
  );
}
