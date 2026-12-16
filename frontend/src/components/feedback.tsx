import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, Loader2, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";

type Tone = "error" | "info" | "success";

const TONES: Record<Tone, string> = {
  error: "border-error-container bg-error-container text-on-error-container [&>svg]:text-on-error-container",
  info: "border-primary-container bg-primary-container text-on-primary-container [&>svg]:text-on-primary-container",
  success: "border-tertiary-container bg-tertiary-container text-on-tertiary-container [&>svg]:text-on-tertiary-container",
};

const ICONS: Record<Tone, typeof CircleAlert> = {
  error: CircleAlert,
  info: Info,
  success: CircleCheck,
};

export function AppAlert({
  tone = "error",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  const AlertIcon = ICONS[tone];
  return (
    <Alert className={cn(TONES[tone], className)}>
      <AlertIcon />
      <AlertDescription className="text-current">{children}</AlertDescription>
    </Alert>
  );
}

export function LoadingState({ label = "Memuat…", className }: { label?: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground", className)}>
      <Loader2 className="size-5 animate-spin" />
      {label}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  retrying = false,
}: {
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <Empty className="gap-4 py-6">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert /></EmptyMedia>
        <EmptyTitle>Gagal memuat</EmptyTitle>
        <EmptyDescription>{message ?? "Coba lagi nanti."}</EmptyDescription>
      </EmptyHeader>
      {onRetry ? (
        <EmptyContent>
          <Button type="button" variant="outline" onClick={onRetry} loading={retrying}>
            Coba lagi
          </Button>
        </EmptyContent>
      ) : null}
    </Empty>
  );
}
