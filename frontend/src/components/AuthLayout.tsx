import type { ReactNode } from "react";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";

interface AuthLayoutProps {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-surface-container-low px-4 py-8 sm:px-6">
      <div className="w-full max-w-md">
        <Card variant="elevated" className="gap-0 overflow-hidden rounded-xl border border-outline-variant/60 bg-surface-container-lowest py-0">
          <CardHeader className="gap-2 px-6 pt-7 text-left sm:px-8 sm:pt-8">
            <h1 className="md-headline-small">{title}</h1>
            {description ? (
              <CardDescription className="max-w-sm text-sm leading-5 text-on-surface-variant">
                {description}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="px-6 pb-6 pt-5 sm:px-8 sm:pb-8">{children}</CardContent>
        </Card>

        {footer ? <div className="mt-5 text-center text-sm leading-5 text-on-surface-variant">{footer}</div> : null}
      </div>
    </div>
  );
}
