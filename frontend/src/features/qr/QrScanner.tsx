import { useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

function cameraError(error: unknown): string {
  if (!window.isSecureContext) {
    return "Kamera tidak tersedia. Masukkan token manual.";
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return "Kamera tidak didukung. Masukkan token manual.";
  }
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "Akses kamera ditolak. Izinkan kamera atau masukkan token manual.";
    }
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
      return "Kamera tidak ditemukan. Masukkan token manual.";
    }
    if (error.name === "NotReadableError") {
      return "Kamera sedang dipakai aplikasi lain. Masukkan token manual.";
    }
  }
  return "Kamera tidak bisa dibuka. Masukkan token manual.";
}

export function QrScanner({ onDecode }: { onDecode: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const handledRef = useRef(false);
  const mountedRef = useRef(true);
  const [starting, setStarting] = useState(false);
  const [active, setActive] = useState(false);

  async function start() {
    if (!videoRef.current || active || starting) return;
    if (!window.confirm("Buka kamera untuk memindai QR?")) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      toast.error(cameraError(null));
      return;
    }
    setStarting(true);
    handledRef.current = false;
    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } } },
        videoRef.current,
        (result, _error, callbackControls) => {
          if (!result || handledRef.current) return;
          handledRef.current = true;
          callbackControls?.stop();
          controlsRef.current = null;
          if (mountedRef.current) {
            setActive(false);
            onDecode(result.getText());
          }
        },
      );
      if (handledRef.current || !mountedRef.current) {
        controls.stop();
        return;
      }
      controlsRef.current = controls;
      setActive(true);
    } catch (caught) {
      if (mountedRef.current) toast.error(cameraError(caught));
    } finally {
      if (mountedRef.current) setStarting(false);
    }
  }

  function stop() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setActive(false);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-lg border bg-foreground">
        <video
          ref={videoRef}
          className="aspect-square w-full object-cover"
          muted
          playsInline
          autoPlay
          aria-label="Pratinjau kamera untuk memindai QR"
        />
        {active ? (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="relative size-3/5">
              <span className="qr-scanline absolute inset-x-0 h-0.5 rounded-full bg-primary-foreground shadow-[0_0_10px_rgba(255,255,255,0.9)]" />
              <span className="absolute left-0 top-0 size-6 rounded-tl-lg border-l-4 border-t-4 border-primary-foreground" />
              <span className="absolute right-0 top-0 size-6 rounded-tr-lg border-r-4 border-t-4 border-primary-foreground" />
              <span className="absolute bottom-0 left-0 size-6 rounded-bl-lg border-b-4 border-l-4 border-primary-foreground" />
              <span className="absolute bottom-0 right-0 size-6 rounded-br-lg border-b-4 border-r-4 border-primary-foreground" />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 grid place-items-center px-6 text-center text-xs text-primary-foreground/70">
            Kamera nonaktif.
          </div>
        )}
      </div>

      {active ? (
        <div className="flex justify-center">
          <Button type="button" variant="outline" onClick={stop} className="w-full max-w-56">Matikan kamera</Button>
        </div>
      ) : (
        <div className="flex justify-center">
          <Button type="button" onClick={() => void start()} loading={starting} className="w-full max-w-56">Nyalakan kamera</Button>
        </div>
      )}
    </div>
  );
}
