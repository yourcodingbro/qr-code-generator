import { Button, Container, FadeIn, Input, Label } from "@yourcodingbro/components";
import { ArrowRight, MoveRight } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { FeatureRow } from "@/components/feature-row";
import { MetricTile } from "@/components/metric-tile";
import { ProductFrame } from "@/components/product-frame";
import { StepList } from "@/components/step-list";
import { messages } from "@/config/messages";
import { DashboardQrList } from "@/features/dashboard/components/dashboard-qr-list";
import { summarizeDashboard } from "@/features/dashboard/overview";
import { CampaignPrintMockup } from "@/features/marketing/components/campaign-print-mockup";
import { DestinationEditorCrop } from "@/features/marketing/components/destination-editor-crop";
import {
  SAMPLE_FLYER_URL,
  SAMPLE_NOW,
  SAMPLE_QR_ROWS,
  SAMPLE_SIGN_URL,
} from "@/features/marketing/sample-campaign";
import { formatNumber } from "@/lib/format";

const t = messages.landing;
const sample = summarizeDashboard(SAMPLE_QR_ROWS);

function PrimaryCta() {
  return (
    <Button asChild size="lg" className="h-12 px-6 text-base">
      <Link href="/register">
        {t.cta} <ArrowRight aria-hidden />
      </Link>
    </Button>
  );
}

/** Illustrations are described once and made non-interactive (they contain mock UI). */
function Illustration({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="img" aria-label={label}>
      <div inert>{children}</div>
    </div>
  );
}

function Flyer({ className }: { className?: string }) {
  return (
    <CampaignPrintMockup
      variant="flyer"
      {...t.flyer}
      qrData={SAMPLE_FLYER_URL}
      className={className}
    />
  );
}

function Sign({ className }: { className?: string }) {
  return (
    <CampaignPrintMockup
      variant="sign"
      {...t.sign}
      qrData={SAMPLE_SIGN_URL}
      className={className}
    />
  );
}

function Placement({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="grid gap-2">
      {children}
      <figcaption className="text-center text-xs text-fg-3">{label}</figcaption>
    </figure>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header>
        <Container className="flex items-center justify-between gap-4 py-5">
          <Logo />
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Fő navigáció">
            <Button asChild variant="ghost">
              <Link href="/login">{t.navLogin}</Link>
            </Button>
            <Button asChild variant="outline" className="hidden sm:inline-flex">
              <Link href="/register">{t.navRegister}</Link>
            </Button>
          </nav>
        </Container>
      </header>

      <main className="flex-1">
        {/* Hero: printed code in place + the editor changing its destination. */}
        <Container className="grid items-center gap-14 pt-10 pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-16 lg:pt-16 lg:pb-32">
          <div className="max-w-xl">
            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">
              {t.heroTitle}
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-pretty text-fg-2 sm:text-xl">
              {t.heroBody}
            </p>
            <div className="mt-10">
              <PrimaryCta />
            </div>
          </div>

          <Illustration label={t.heroVisualLabel}>
            {/* A street wall with the campaign poster; the editor overlaps it from desktop width. */}
            <div className="relative rounded-[2rem] bg-[radial-gradient(120%_80%_at_20%_0%,#3b4556_0%,#1c2330_55%,#121721_100%)] p-6 sm:p-10 lg:pb-28">
              <div className="mx-auto max-w-[13rem] -rotate-2 text-[clamp(0.85rem,2.6vw,1.05rem)] sm:max-w-[17rem] lg:ml-2 lg:max-w-[19rem]">
                <Flyer />
              </div>
              <DestinationEditorCrop className="mt-6 lg:absolute lg:right-[-1.5rem] lg:bottom-[-2rem] lg:mt-0 lg:w-[22rem]" />
            </div>
            <p className="mt-6 flex items-center justify-center gap-2 text-sm font-medium text-amber-200 lg:mt-14">
              <MoveRight className="size-4 -rotate-90" aria-hidden /> {t.sameCodeNote}
            </p>
          </Illustration>
        </Container>

        {/* Compare placements: two assets, one dashboard crop. */}
        <div className="border-y border-line bg-surface/40 py-24 lg:py-32">
          <Container>
            <FeatureRow
              id="compare-title"
              title={t.compareTitle}
              body={
                <>
                  <p>{t.compareBody}</p>
                  <p className="mt-4 text-sm text-fg-3">{t.compareNote}</p>
                </>
              }
              reverse
              visual={
                <FadeIn>
                  <Illustration label={t.compareVisualLabel}>
                    <div className="grid gap-8">
                      <div className="mx-auto grid w-full max-w-md grid-cols-2 items-end gap-6 text-[clamp(0.6rem,2.2vw,0.8rem)]">
                        <Placement label={t.flyer.label}>
                          <Flyer className="rotate-[-1.5deg]" />
                        </Placement>
                        <Placement label={t.sign.label}>
                          <Sign className="rotate-[1deg]" />
                        </Placement>
                      </div>
                      <ProductFrame label={messages.dashboard.title} note={t.sampleData}>
                        <DashboardQrList qrCodes={sample.qrCodes} now={SAMPLE_NOW} sample />
                      </ProductFrame>
                    </div>
                  </Illustration>
                </FadeIn>
              }
            />
          </Container>
        </div>

        {/* How it works: three steps, each with a product visual. */}
        <section aria-labelledby="steps-title" className="py-24 lg:py-32">
          <Container>
            <h2
              id="steps-title"
              className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              {t.stepsTitle}
            </h2>
            <StepList
              className="mt-12"
              steps={[
                {
                  ...t.steps[0],
                  visual: (
                    <Illustration label={t.steps[0].title}>
                      <div className="grid w-full max-w-sm gap-3 text-left">
                        <div className="grid gap-1.5">
                          <Label htmlFor="step-name">{messages.qr.name}</Label>
                          <Input id="step-name" readOnly value={t.sampleRows[0].name} />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor="step-url">{messages.qr.destinationUrl}</Label>
                          <Input id="step-url" readOnly value={t.sampleDestination} />
                        </div>
                      </div>
                    </Illustration>
                  ),
                },
                {
                  ...t.steps[1],
                  visual: (
                    <Illustration label={t.steps[1].title}>
                      <div className="w-28 rotate-[-2deg] text-[0.55rem] sm:w-32">
                        <Flyer />
                      </div>
                    </Illustration>
                  ),
                },
                {
                  ...t.steps[2],
                  visual: (
                    <Illustration label={t.steps[2].title}>
                      <div className="grid w-full max-w-xs gap-3">
                        <MetricTile
                          label={messages.dashboard.totalScans}
                          value={formatNumber(sample.totalScans)}
                        />
                        <p className="grid text-center text-sm">
                          <span className="truncate text-fg-3 line-through">
                            {t.sampleDestination}
                          </span>
                          <span className="truncate">↓ {t.sampleNewDestination}</span>
                        </p>
                      </div>
                    </Illustration>
                  ),
                },
              ]}
            />
          </Container>
        </section>

        {/* Closing CTA. */}
        <section aria-labelledby="final-title" className="border-t border-line bg-surface/40">
          <Container maxWidth={1024} className="flex flex-col items-center py-24 text-center">
            <h2
              id="final-title"
              className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              {t.finalTitle}
            </h2>
            <p className="mt-4 max-w-md text-lg text-fg-2">{t.finalBody}</p>
            <div className="mt-10">
              <PrimaryCta />
            </div>
          </Container>
        </section>
      </main>

      <footer className="border-t border-line">
        <Container className="flex flex-col gap-2 py-6 text-sm text-fg-3 sm:flex-row sm:justify-between">
          <span>© {messages.brand.name}</span>
          <Link href="/privacy" className="rounded hover:text-foreground">
            {messages.nav.privacy}
          </Link>
        </Container>
      </footer>
    </div>
  );
}
