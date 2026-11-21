import Link from "next/link";

import { Button } from "@/components/ui/button";
import { messages } from "@/config/messages";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center">
      <div>
        <p className="text-sm font-medium text-[oklch(0.75_0.15_255)]">404</p>
        <h1 className="mt-2 text-2xl font-semibold">{messages.common.notFoundTitle}</h1>
        <Button asChild className="mt-6" size="lg">
          <Link href="/">{messages.common.home}</Link>
        </Button>
      </div>
    </main>
  );
}
