import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-5">
      <div className="w-full max-w-sm text-center">
        <div className="flex justify-center"><Brand /></div>
        <p className="mt-8 text-6xl font-bold tracking-tight text-primary/20">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Halaman ini tidak tersedia.</p>
        <Button asChild className="mt-6">
          <Link to="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </div>
  );
}
