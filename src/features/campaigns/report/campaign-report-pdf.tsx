import "server-only";

import { fileURLToPath } from "node:url";

import { Document, Font, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";

import { messages } from "@/config/messages";
import { formatDate, formatNumber } from "@/lib/format";

import type { CampaignReport } from "./report-model";

// Geist (the app font, SIL OFL, see fonts/OFL-LICENSE.txt) is embedded so Hungarian
// letters such as ő and ű render; the PDF standard fonts cannot encode them.
// Static `new URL(..., import.meta.url)` literals let the bundler trace and ship the files.
const GEIST_REGULAR = fileURLToPath(new URL("./fonts/Geist-Regular.ttf", import.meta.url));
const GEIST_BOLD = fileURLToPath(new URL("./fonts/Geist-Bold.ttf", import.meta.url));
Font.register({
  family: "Geist",
  fonts: [
    { src: GEIST_REGULAR, fontWeight: 400 },
    { src: GEIST_BOLD, fontWeight: 700 },
  ],
});
// Long URLs may break anywhere, without an inserted hyphen (it would corrupt the URL);
// words in names are not hyphenated.
Font.registerHyphenationCallback((word) =>
  /^https?:\/\//.test(word) ? word.split("").map((string) => ({ string, hyphen: null })) : [word],
);

const BRAND = "#2563eb";
const INK = "#0f172a";
const MUTED = "#64748b";
const LINE = "#e2e8f0";

const s = StyleSheet.create({
  page: {
    fontFamily: "Geist",
    // No ligatures, so copied text matches the source (Geist 'tt' turned "https" into "htps").
    fontFeatureSettings: { liga: false, clig: false },
    fontSize: 9,
    color: INK,
    paddingTop: 92,
    paddingBottom: 56,
    paddingHorizontal: 40,
  },
  runningHeader: {
    position: "absolute",
    top: 32,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: LINE,
    paddingBottom: 6,
    fontSize: 8,
    color: MUTED,
  },
  brand: { color: BRAND, fontWeight: 700 },
  repeatedHeader: { position: "absolute", top: 62, left: 40, right: 40 },
  footer: {
    position: "absolute",
    bottom: 28,
    left: 40,
    right: 40,
    fontSize: 8,
    color: MUTED,
    textAlign: "right",
  },
  title: { fontSize: 18, fontWeight: 700, marginBottom: 4 },
  date: { color: MUTED, marginBottom: 16 },
  summary: { flexDirection: "row", gap: 12, marginBottom: 10 },
  summaryBox: {
    flexGrow: 1,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 6,
    padding: 10,
  },
  summaryLabel: { color: MUTED, marginBottom: 2 },
  summaryValue: { fontSize: 18, fontWeight: 700 },
  note: { color: MUTED, fontSize: 8, marginBottom: 16 },
  empty: { marginTop: 8, padding: 12, backgroundColor: "#f8fafc", borderRadius: 6 },
  headRow: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    fontWeight: 700,
  },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: LINE },
  cell: { paddingVertical: 6, paddingHorizontal: 6 },
  colName: { width: "26%" },
  colUrl: { width: "42%" },
  colScans: { width: "11%", textAlign: "right" },
  colDate: { width: "21%", textAlign: "right" },
});

function TableHeader() {
  const c = messages.campaigns.report.columns;
  return (
    <View style={s.headRow}>
      <Text style={[s.cell, s.colName]}>{c.name}</Text>
      <Text style={[s.cell, s.colUrl]}>{c.destination}</Text>
      <Text style={[s.cell, s.colScans]}>{c.scans}</Text>
      <Text style={[s.cell, s.colDate]}>{c.created}</Text>
    </View>
  );
}

export function CampaignReportDocument({ report }: { report: CampaignReport }) {
  const t = messages.campaigns.report;
  const title = t.title(report.campaignName);
  return (
    <Document title={title} author={t.brand} creator={t.brand} language="hu-HU">
      <Page size="A4" style={s.page}>
        <View style={s.runningHeader} fixed>
          <Text style={s.brand}>{t.brand}</Text>
          <Text>{report.campaignName}</Text>
        </View>
        {/* Column headers repeat on every page after the first. */}
        <View
          style={s.repeatedHeader}
          fixed
          render={({ pageNumber }) => (pageNumber > 1 ? <TableHeader /> : null)}
        />
        <Text
          style={s.footer}
          fixed
          render={({ pageNumber, totalPages }) => t.page(pageNumber, totalPages)}
        />

        <Text style={s.title}>{title}</Text>
        <Text style={s.date}>{t.exportedAt(formatDate(report.generatedAt.toISOString()))}</Text>
        <View style={s.summary}>
          <View style={s.summaryBox}>
            <Text style={s.summaryLabel}>{t.totalCodes}</Text>
            <Text style={s.summaryValue}>{formatNumber(report.totalQrCodes)}</Text>
          </View>
          <View style={s.summaryBox}>
            <Text style={s.summaryLabel}>{t.totalScans}</Text>
            <Text style={s.summaryValue}>{formatNumber(report.totalScans)}</Text>
          </View>
        </View>
        <Text style={s.note}>{t.scanNote}</Text>

        {report.rows.length === 0 ? (
          <Text style={s.empty}>{t.empty}</Text>
        ) : (
          <View>
            <TableHeader />
            {report.rows.map((row, i) => (
              // A row never splits across pages.
              <View key={i} style={s.row} wrap={false}>
                <Text style={[s.cell, s.colName]}>{row.name}</Text>
                <Text style={[s.cell, s.colUrl]}>{row.destinationUrl}</Text>
                <Text style={[s.cell, s.colScans]}>{formatNumber(row.scanCount)}</Text>
                <Text style={[s.cell, s.colDate]}>{formatDate(row.createdAt)}</Text>
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
}

export function renderCampaignReport(report: CampaignReport): Promise<Buffer> {
  return renderToBuffer(<CampaignReportDocument report={report} />);
}
