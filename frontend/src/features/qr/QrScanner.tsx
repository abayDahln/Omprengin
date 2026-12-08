import { useEffect, useRef, useState } from "react";
import { BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";

function cameraError(error: unknown): string {
  if (!window.isSecureContext) {
    return "Kamera hanya bisa dipakai lewat HTTPS atau localhost. Masukkan token manual.";
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    return "Browser ini tidak mendukung akses kamera. Masukkan token manual.";
  }
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "Akses kamera ditolak. Izinkan kamera di pengaturan browser, atau masukkan token manual.";
    }
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
      return "Kamera tidak ditemukan di perangkat ini. Masukkan token manual.";
    }
    if (error.name === "NotReadableError") {
      return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu atau masukkan token manual.";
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
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (!videoRef.current || active || starting) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError(cameraError(null));
      return;
    }
    setError(null);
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
      if (mountedRef.current) setError(cameraError(caught));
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
      <div className="relative overflow-hidden rounded-2xl bg-ink ring-1 ring-line">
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
              <span className="absolute inset-x-0 top-0 h-0.5 rounded-full bg-brand-400/80" />
              <span className="absolute left-0 top-0 size-6 rounded-tl-lg border-l-4 border-t-4 border-brand-400" />
              <span className="absolute right-0 top-0 size-6 rounded-tr-lg border-r-4 border-t-4 border-brand-400" />
              <span className="absolute bottom-0 left-0 size-6 rounded-bl-lg border-b-4 border-l-4 border-brand-400" />
              <span className="absolute bottom-0 right-0 size-6 rounded-br-lg border-b-4 border-r-4 border-brand-400" />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 grid place-items-center px-6 text-center text-xs text-brand-200">
            Kamera nonaktif. Nyalakan kamera untuk memindai QR.
          </div>
        )}
      </div>

      {error ? <Alert>{error}</Alert> : null}

      {active ? (
        <Button type="button" variant="secondary" onClick={stop} className="w-full">Matikan kamera</Button>
      ) : (
        <Button type="button" onClick={() => void start()} loading={starting} className="w-full">Nyalakan kamera</Button>
      )}
      <p className="text-xs leading-relaxed text-muted">
        Arahkan kamera ke QR staff. Kamera memerlukan HTTPS atau localhost; token manual selalu tersedia.
      </p>
    </div>
  );
}
