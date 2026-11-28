import { formatDateTime, formatRelativeTime } from "@/lib/format";

export type RelativeTimeProps = {
  /** ISO timestamp. */
  dateTime: string;
  /** Reference time; pass a fixed value for stable output (sample data, tests). */
  now?: Date;
  className?: string;
};

/** "5 perccel ezelőtt" with the exact date and time as tooltip and machine-readable value. */
export function RelativeTime({ dateTime, now, className }: RelativeTimeProps) {
  return (
    <time dateTime={dateTime} title={formatDateTime(dateTime)} className={className}>
      {formatRelativeTime(dateTime, now)}
    </time>
  );
}
