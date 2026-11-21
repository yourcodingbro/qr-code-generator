import { Badge } from "@/components/ui/badge";
import { messages } from "@/config/messages";
import { cn } from "@/lib/utils";

export function QrStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5",
        isActive ? "border-success/40 text-success" : "border-border text-muted-foreground",
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", isActive ? "bg-success" : "bg-muted-foreground")}
      />
      {isActive ? messages.qr.active : messages.qr.inactive}
    </Badge>
  );
}
