import { LogOut } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { messages } from "@/config/messages";
import { signOut } from "@/features/auth/actions/auth-actions";
import { AvatarPicker } from "@/features/profile/components/avatar-picker";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { getCurrentProfile } from "@/features/profile/queries";

export const metadata: Metadata = { title: messages.profile.title };

const cardClass = "[--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]";

export default async function SettingsPage() {
  // Always loaded from the database for this request (no client-only state).
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  const t = messages.profile;

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.title} description={t.description} />
      <div className="grid gap-6">
        <Card className={cardClass}>
          <CardHeader>
            <CardTitle>{t.personalSection}</CardTitle>
            <CardDescription>{t.personalHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <ProfileForm
              email={profile.email}
              defaultValues={{
                firstName: profile.firstName ?? "",
                lastName: profile.lastName ?? "",
              }}
            />
          </CardContent>
        </Card>

        <Card className={cardClass}>
          <CardHeader>
            <CardTitle>{t.avatarSection}</CardTitle>
          </CardHeader>
          <CardContent>
            <AvatarPicker profile={profile} />
          </CardContent>
        </Card>

        <Card className={cardClass}>
          <CardHeader>
            <CardTitle>{t.accountSection}</CardTitle>
            <CardDescription>
              {messages.settings.signedInAs}{" "}
              <span className="font-medium text-foreground">{profile.email}</span>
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
    </div>
  );
}
