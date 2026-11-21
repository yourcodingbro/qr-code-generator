import { ArrowRight, BarChart3, Link2, QrCode, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { messages } from "@/config/messages";

const features = [
  {
    icon: QrCode,
    title: "Dinamikus QR-kódok",
    text: "A nyomtatott kód változatlan marad – a cél URL bármikor módosítható.",
  },
  {
    icon: BarChart3,
    title: "Valós statisztikák",
    text: "Napi egyedi és új látogatók, botok nélkül, Europe/Budapest idő szerint.",
  },
  {
    icon: ShieldCheck,
    title: "Adatvédelem elöl",
    text: "Nyers IP-címet nem tárolunk; a látogatók anonim azonosítót kapnak.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Fő navigáció">
          <Button asChild variant="ghost" size="lg">
            <Link href="/login">{messages.nav.login}</Link>
          </Button>
          <Button asChild size="lg">
            <Link href="/register">{messages.nav.register}</Link>
          </Button>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 sm:px-6">
        <section className="flex flex-col items-center py-16 text-center sm:py-24">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-[oklch(0.82_0.1_258)]">
            <Link2 className="size-3.5" aria-hidden />
            qr.yourcodingbro.com/r/…
          </span>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            QR-kódok, amelyek{" "}
            <span className="bg-gradient-to-r from-[oklch(0.75_0.15_250)] to-[oklch(0.7_0.17_280)] bg-clip-text text-transparent">
              veled együtt változnak
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
            {messages.brand.tagline} Hozz létre permanens QR-linket, módosítsd a célját
            újranyomtatás nélkül, és nézd meg, hányan nyitották meg.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-11 px-5 text-base">
              <Link href="/register">
                Kezdés ingyen <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-5 text-base">
              <Link href="/login">{messages.nav.login}</Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 pb-20 sm:grid-cols-3" aria-label="Funkciók">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border bg-card/60 p-6">
              <Icon className="mb-4 size-6 text-[oklch(0.75_0.15_255)]" aria-hidden />
              <h2 className="font-medium">{title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
          <span>© {messages.brand.name}</span>
          <Link href="/privacy" className="rounded hover:text-foreground">
            {messages.nav.privacy}
          </Link>
        </div>
      </footer>
    </div>
  );
}
