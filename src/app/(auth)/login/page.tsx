import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { messages } from "@/config/messages";
import { AuthForm } from "@/features/auth/components/auth-form";

export const metadata: Metadata = { title: messages.auth.loginTitle };

export default function LoginPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
