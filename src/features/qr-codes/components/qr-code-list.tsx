import { BarChart3, ChevronRight, Copy, Plus, QrCode } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { messages } from "@/config/messages";
import {
  qrTargetLabel,
  qrTypeOf,
  type QrCodeListItem as QrCodeRow,
} from "@/features/qr-codes/types";
import { formatDateTime } from "@/lib/format";
import { qrPayloadUrl } from "@/lib/qr/public-page";

import { QrStatusBadge } from "./qr-status-badge";

export function QrCodeEmptyState() {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/40 px-6 py-14 text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-primary/15">
        <QrCode className="size-6 text-[oklch(0.78_0.13_255)]" aria-hidden />
      </span>
      <h2 className="mt-4 font-medium">{messages.qr.emptyTitle}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{messages.qr.emptyDescription}</p>
      <Button asChild size="lg" className="mt-6">
        <Link href="/dashboard/qr-codes/new">
          <Plus aria-hidden /> {messages.nav.newQrCode}
        </Link>
      </Button>
    </div>
  );
}

export function QrCodeList({ qrCodes, qrBaseUrl }: { qrCodes: QrCodeRow[]; qrBaseUrl: string }) {
  if (qrCodes.length === 0) return <QrCodeEmptyState />;
  const t = messages.qr;

  return (
    <>
      {/* Mobile: cards */}
      <ul className="grid gap-3 md:hidden">
        {qrCodes.map((qr) => (
          <li key={qr.id} className="rounded-xl border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <Link
                href={`/dashboard/qr-codes/${qr.id}`}
                className="min-w-0 rounded font-medium hover:underline"
              >
                <span className="block truncate">{qr.name}</span>
              </Link>
              <QrStatusBadge isActive={qr.is_active} />
            </div>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {qrTargetLabel(qrTypeOf(qr), qr.destination_url, messages.qrTypes)}
            </p>
            <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
              {qrPayloadUrl(qrTypeOf(qr), qr.slug, qrBaseUrl)}
            </p>
            <div className="mt-3 flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/dashboard/qr-codes/${qr.id}`}>{t.details}</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/dashboard/qr-codes/${qr.id}/analytics`}>
                  <BarChart3 aria-hidden /> {t.statistics}
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/dashboard/qr-codes/new?duplicate=${qr.id}`}>
                  <Copy aria-hidden /> {t.duplicate}
                </Link>
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop: table */}
      <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">{t.name}</TableHead>
              <TableHead>{t.destinationUrl}</TableHead>
              <TableHead>{t.status}</TableHead>
              <TableHead>{t.createdAt}</TableHead>
              <TableHead className="pr-4 text-right">
                <span className="sr-only">Műveletek</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {qrCodes.map((qr) => (
              <TableRow key={qr.id}>
                <TableCell className="max-w-56 pl-4">
                  <Link
                    href={`/dashboard/qr-codes/${qr.id}`}
                    className="block truncate rounded font-medium hover:underline"
                  >
                    {qr.name}
                  </Link>
                  <span className="block truncate font-mono text-xs text-muted-foreground">
                    /r/{qr.slug}
                  </span>
                </TableCell>
                <TableCell className="max-w-72 truncate text-muted-foreground">
                  {qrTargetLabel(qrTypeOf(qr), qr.destination_url, messages.qrTypes)}
                </TableCell>
                <TableCell>
                  <QrStatusBadge isActive={qr.is_active} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDateTime(qr.created_at)}
                </TableCell>
                <TableCell className="pr-4 text-right">
                  <div className="flex justify-end gap-1">
                    <Button asChild variant="ghost" size="icon" aria-label={t.statistics}>
                      <Link href={`/dashboard/qr-codes/${qr.id}/analytics`}>
                        <BarChart3 aria-hidden />
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      aria-label={`${t.duplicate}: ${qr.name}`}
                      title={t.duplicate}
                    >
                      <Link href={`/dashboard/qr-codes/new?duplicate=${qr.id}`}>
                        <Copy aria-hidden />
                      </Link>
                    </Button>
                    <Button asChild variant="ghost" size="icon" aria-label={t.details}>
                      <Link href={`/dashboard/qr-codes/${qr.id}`}>
                        <ChevronRight aria-hidden />
                      </Link>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
