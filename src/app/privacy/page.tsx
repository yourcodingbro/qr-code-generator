import type { Metadata } from "next";

import { Logo } from "@/components/brand/logo";
import { messages } from "@/config/messages";

export const metadata: Metadata = { title: messages.nav.privacy };

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <Logo />
      <main className="mt-10 space-y-6 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Adatvédelem</h1>
        <p>
          A QR-kódok megnyitásakor (a <code>qr.yourcodingbro.com/r/…</code> cím meghívásakor) anonim
          statisztikát rögzítünk a QR-kód tulajdonosa számára.
        </p>
        <h2 className="text-lg font-medium text-foreground">Mit rögzítünk?</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>A megnyitás időpontját.</li>
          <li>Hozzávetőleges helyet: ország, régió, város (a Vercel fejlécei alapján).</li>
          <li>Böngésző, operációs rendszer és eszköztípus nevét.</li>
          <li>Azt, hogy a kérést ismert bot küldte-e.</li>
        </ul>
        <h2 className="text-lg font-medium text-foreground">Mit nem rögzítünk?</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Nyers IP-címet nem tárolunk.</li>
          <li>Pontos koordinátát és irányítószámot nem tárolunk.</li>
          <li>Nevet, e-mail-címet vagy más közvetlen azonosítót a látogatókról nem gyűjtünk.</li>
        </ul>
        <h2 className="text-lg font-medium text-foreground">Anonim látogatóazonosító</h2>
        <p>
          Emberi látogatók esetén egy <code>qr_visitor</code> nevű, csak HTTP-n elérhető első féltől
          származó sütit helyezünk el legfeljebb egy évre. Ennek értékéből egyirányú, titkos kulcsú
          (HMAC-SHA256) hash készül; az adatbázis csak ezt a hash-t tárolja. Ha nincs süti, az első
          azonosító az IP-cím és a böngésző azonosítójának titkos kulcsú hash-éből készül – maga az
          IP-cím nem kerül mentésre.
        </p>
        <p>
          A felismerés valószínűségi alapú: más eszköz, más böngésző, privát mód vagy törölt sütik
          új látogatóként jelenhetnek meg, egy közös böngészőprofil pedig egy látogatónak számíthat.
        </p>
      </main>
    </div>
  );
}
