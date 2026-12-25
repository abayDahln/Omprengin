import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert, ErrorState, LoadingState } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { RequestType } from "../../lib/types";
import {
  TRANSACTIONS_CLOSED_MESSAGE,
  transactionsClosedMessage,
  transactionsOpen,
} from "../menu/transaction-window";
import { useTodayMenu } from "../menu/useTodayMenu";
import { createRequest, getMyMealStatus } from "../requests/api";

export function StaffRequestPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { qrToken?: unknown } | null;
  const qrToken = typeof state?.qrToken === "string" ? state.qrToken : "";

  const [type, setType] = useState<RequestType>("PICKUP");
  const [quantity, setQuantity] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [outstanding, setOutstanding] = useState(0);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const { state: menuState, reload: reloadMenu } = useTodayMenu();

  useEffect(() => {
    if (!qrToken) navigate("/staff/qr?tab=scan", { replace: true });
  }, [navigate, qrToken]);

  useEffect(() => {
    let active = true;
    getMyMealStatus()
      .then((status) => {
        if (!active) return;
        setOutstanding(status.outstanding);
        setStatusLoaded(true);
        if (status.outstanding <= 0) setType("PICKUP");
      })
      .catch(() => { if (active) setStatusLoaded(true); });
    return () => { active = false; };
  }, []);

  function requestErrorMessage(caught: unknown): string {
    if (caught instanceof ApiError) {
      if (caught.status === 400) {
        return caught.message.toLowerCase().includes("already been used")
          ? "QR ini sudah pernah dipakai. Minta QR baru ke penanggung jawab."
          : "QR tidak valid. Minta QR baru ke penanggung jawab.";
      }
      if (caught.status === 403) return "Anda tidak diizinkan mengirim request ini.";
      if (caught.status === 404) return "QR atau menu tidak ditemukan.";
      if (caught.status === 409) {
        const message = caught.message.toLowerCase();
        if (message.includes("transactions are closed")) return TRANSACTIONS_CLOSED_MESSAGE;
        if (message.includes("pickups are closed")) return "Pengambilan sudah ditutup karena pengembalian dimulai.";
        if (message.includes("no pickup to return")) return "Belum ada pengambilan untuk dikembalikan.";
        if (message.includes("return quantity")) return "Jumlah pengembalian melebihi jumlah yang diambil.";
        if (message.includes("daily mbg total")) return "Total MBG harian sudah tercapai.";
        return message.includes("already waiting")
          ? "Request untuk QR ini masih menunggu persetujuan."
          : "Request tidak bisa dikirim. Coba lagi.";
      }
    }
    return errorMessage(caught);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      toast.error("Jumlah minimal 1 porsi.");
      return;
    }
    if (type === "RETURN" && qty > outstanding) {
      toast.error(`Pengembalian maksimal ${outstanding} porsi.`);
      return;
    }

    setSubmitting(true);
    try {
      const request = await createRequest({ qr_token: qrToken, type, quantity: qty });
      navigate("/staff/qr?tab=scan", { replace: true });
      toast.success(`Request ${REQUEST_TYPE_LABELS[request.type].toLowerCase()} ${qty} porsi terkirim.`);
    } catch (caught) {
      toast.error(requestErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  if (!qrToken) return null;

  const canReturn = outstanding > 0;

  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 gap-1.5 px-2 text-muted-foreground">
        <Link to="/staff/qr?tab=scan">
          <ArrowLeft className="size-4" />
          Kembali ke scan
        </Link>
      </Button>

      <PageHeader title="Kirim request" description="QR berhasil dipindai. Masukkan jumlah porsi." />

      {menuState.status === "loading" ? (
        <LoadingState label="Memuat status MBG…" />
      ) : menuState.status === "error" ? (
        <ErrorState message={menuState.message ?? "Status MBG gagal dimuat."} onRetry={reloadMenu} />
      ) : !transactionsOpen(menuState.menu) ? (
        <AppAlert tone="info">{transactionsClosedMessage(menuState.menu)}</AppAlert>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Jenis request</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Tabs value={type} onValueChange={(value) => setType(value as RequestType)}>
                <TabsList className="w-full">
                  <TabsTrigger value="PICKUP" className="flex-1">Pengambilan</TabsTrigger>
                  {statusLoaded && canReturn ? (
                    <TabsTrigger value="RETURN" className="flex-1">Pengembalian</TabsTrigger>
                  ) : null}
                </TabsList>
              </Tabs>
              {statusLoaded && !canReturn ? (
                <p className="text-xs text-muted-foreground">
                  Pengembalian muncul setelah Anda mengambil porsi hari ini.
                </p>
              ) : null}
              {canReturn ? (
                <p className="text-xs text-muted-foreground">
                  Belum dikembalikan: <span className="font-medium text-foreground">{outstanding} porsi</span>
                </p>
              ) : null}

              <FormField label="Porsi" htmlFor="request-quantity">
                <Input
                  id="request-quantity"
                  type="number"
                  min="1"
                  max={type === "RETURN" && canReturn ? outstanding : undefined}
                  step="1"
                  inputMode="numeric"
                  autoFocus
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  disabled={submitting}
                />
              </FormField>
            </CardContent>
          </Card>

          <Button type="submit" className="w-full" loading={submitting}>
            {submitting ? "Mengirim…" : "Kirim request"}
          </Button>
        </form>
      )}
    </div>
  );
}
