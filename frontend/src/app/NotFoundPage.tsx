import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";

export function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-cream px-5">
      <div className="w-full max-w-sm text-center">
        <div className="flex justify-center"><Brand /></div>
        <p className="mt-8 font-display text-6xl font-bold tracking-[-0.04em] text-brand-200">404</p>
        <h1 className="mt-2 text-2xl font-bold text-ink">Halaman tidak ditemukan</h1>
        <p className="mt-1.5 text-sm text-muted">Alamat yang Anda buka tidak tersedia.</p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-brand-500 px-5 text-sm font-semibold text-white shadow-float transition hover:bg-brand-600"
        >
          Kembali ke beranda
        </Link>
      </div>
    </div>
  );
}
