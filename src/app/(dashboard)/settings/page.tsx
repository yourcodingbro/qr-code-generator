import { LogOut } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { messages } from "@/config/messages";
import { signOut } from "@/features/auth/actions/auth-actions";
import { requireUser } from "@/features/auth/queries";

export const metadata: Metadata = { title: messages.settings.title };

export default async function SettingsPage() {
  const user = await requireUser();
  const t = messages.settings;
  return (
    <div className="max-w-2xl">
      <PageHeader title={t.title} description={t.description} />
      <Card>
        <CardHeader>
          <CardTitle>{messages.nav.account}</CardTitle>
          <CardDescription>
            {t.signedInAs} <span className="font-medium text-foreground">{user.email}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="lg">
              <LogOut aria-hidden /> {messages.nav.logout}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
