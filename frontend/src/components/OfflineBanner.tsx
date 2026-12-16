import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { AppAlert } from "./feedback";

/** Thin bar shown while the browser is offline; API calls will fail until it returns. */
export function OfflineBanner() {
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="mb-4">
      <AppAlert tone="info">
        <span className="inline-flex items-center gap-2">
          <WifiOff className="size-4" />
          Anda sedang offline.
        </span>
      </AppAlert>
    </div>
  );
}
