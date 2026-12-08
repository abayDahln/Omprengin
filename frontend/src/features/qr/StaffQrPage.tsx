import { useSearchParams } from "react-router-dom";
import { MyQrPanel } from "./MyQrPanel";
import { ScanPanel } from "./ScanPanel";

export function StaffQrPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "scan" ? "scan" : "qr";

  function changeTab(next: "qr" | "scan") {
    setParams(next === "scan" ? { tab: "scan" } : {});
  }

  return (
    <div>
      <header>
        <h1 className="page-title">QR & scan</h1>
        <p className="page-subtitle">Buat QR milik Anda, atau pindai QR staff lain untuk siswa dan staff.</p>
      </header>

      <div className="mt-5 flex gap-1 rounded-full bg-brand-50 p-1">
        <button
          type="button"
          onClick={() => changeTab("qr")}
          className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${
            tab === "qr" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          QR saya
        </button>
        <button
          type="button"
          onClick={() => changeTab("scan")}
          className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${
            tab === "scan" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          Scan
        </button>
      </div>

      <div className="mt-4">
        {tab === "qr" ? <MyQrPanel /> : <ScanPanel />}
      </div>
    </div>
  );
}
