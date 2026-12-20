import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert, ErrorState, LoadingState } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { ClassSummary, Distribution, RequestType } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { fetchMyClass } from "../distributions/api";
import {
  TRANSACTIONS_CLOSED_MESSAGE,
  transactionsClosedMessage,
  transactionsOpen,
} from "../menu/transaction-window";
import { useTodayMenu } from "../menu/useTodayMenu";
import { createRequest } from "../requests/api";

export function StudentRequestPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const state = location.state as { qrToken?: unknown } | null;
  const qrToken = typeof state?.qrToken === "string" ? state.qrToken : "";
  const [classInfo, setClassInfo] = useState<ClassSummary | null>(session?.user.class ?? null);
  const [distribution, setDistribution] = useState<Distribution | null>(null);
  const [classLoading, setClassLoading] = useState(true);
  const [type, setType] = useState<RequestType>("PICKUP");
  const [quantity, setQuantity] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const { state: menuState, reload: reloadMenu } = useTodayMenu();

  useEffect(() => {
    if (!qrToken) navigate("/siswa/scan", { replace: true });
  }, [navigate, qrToken]);

  useEffect(() => {
    if (!qrToken) return;
    const controller = new AbortController();
    // The pickup/return state is per class, so any classmate's activity changes
    // which requests this student is allowed to make.
    fetchMyClass(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setClassInfo(data.class);
        setDistribution(data.distribution);
      })
      .catch(() => {
        // Keep the session's class as a fallback when the summary fails to load.
      })
      .finally(() => {
        if (!controller.signal.aborted) setClassLoading(false);
      });
    return () => controller.abort();
  }, [qrToken]);

  const pickedUp = distribution?.totalPickedUp ?? 0;
  const returned = distribution?.totalReturned ?? 0;
  const capacity = classInfo?.studentCapacity ?? 0;
  const outstanding = Math.max(0, pickedUp - returned);

  // Pickup is open until the class has taken its full quota; it closes once the
  // class starts returning. Returns are only possible while ompreng are outstanding.
  const canPickup = pickedUp < capacity && returned === 0;
  const canReturn = outstanding > 0;
  const availableTypes: RequestType[] = [];
  if (canPickup) availableTypes.push("PICKUP");
  if (canReturn) availableTypes.push("RETURN");

  const activeType: RequestType = availableTypes.includes(type)
    ? type
    : availableTypes[0] ?? "PICKUP";
  const maxQuantity = activeType === "RETURN" ? Math.max(1, outstanding) : capacity;
  const noRequestPossible = !classLoading && classInfo !== null && availableTypes.length === 0;

  function requestErrorMessage(caught: unknown): string {
    if (caught instanceof ApiError) {
      if (caught.status === 400) {
        return caught.message.toLowerCase().includes("already been used")
          ? "QR ini sudah pernah dipakai. Minta QR baru ke Staff Sekolah."
          : "QR tidak valid atau sudah kedaluwarsa. Minta QR baru ke Staff Sekolah.";
      }
      if (caught.status === 404) return "Menu belum tersedia. Coba lagi nanti.";
      if (caught.status === 409) {
        const message = caught.message.toLowerCase();
        if (message.includes("transactions are closed")) return TRANSACTIONS_CLOSED_MESSAGE;
        if (message.includes("already waiting")) {
          return "Request untuk QR ini masih menunggu persetujuan.";
        }
        return "Request tidak dapat dikirim. Coba lagi.";
      }
    }
    return errorMessage(caught);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      toast.error("Jumlah minimal 1.");
      return;
    }
    if (classInfo && qty > maxQuantity) {
      toast.error(`Jumlah tidak boleh melebihi ${maxQuantity} porsi.`);
      return;
    }

    setSubmitting(true);
    try {
      const request = await createRequest({ qr_token: qrToken, type: activeType, quantity: qty });
      navigate("/siswa/scan", { replace: true });
      toast.success(`Request ${REQUEST_TYPE_LABELS[request.type].toLowerCase()} terkirim.`, {
        action: { label: "Lihat riwayat", onClick: () => navigate("/siswa/riwayat") },
      });
    } catch (caught) {
      toast.error(requestErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  if (!qrToken) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jenis & jumlah porsi"
        description="QR berhasil dipindai. Lengkapi request kamu."
        actions={<Button asChild variant="ghost" size="sm"><Link to="/siswa/scan">Kembali ke scan</Link></Button>}
      />

      {!classInfo ? <AppAlert>Akun belum terhubung ke kelas. Hubungi Staff Sekolah.</AppAlert> : null}

      {menuState.status === "loading" ? (
        <LoadingState label="Memuat status MBG…" />
      ) : menuState.status === "error" ? (
        <ErrorState message={menuState.message ?? "Status MBG gagal dimuat."} onRetry={reloadMenu} />
      ) : !transactionsOpen(menuState.menu) ? (
        <AppAlert tone="info">{transactionsClosedMessage(menuState.menu)}</AppAlert>
      ) : noRequestPossible ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detail request</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Semua ompreng kelas sudah dikembalikan hari ini. Tidak ada request yang bisa diajukan.
            </p>
          </CardContent>
        </Card>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Detail request</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {classLoading ? (
                <Skeleton className="h-10 w-full rounded-full" />
              ) : (
                <Tabs value={activeType} onValueChange={(value) => setType(value as RequestType)}>
                  <TabsList className="w-full">
                    {availableTypes.map((value) => (
                      <TabsTrigger key={value} value={value} className="flex-1">
                        {REQUEST_TYPE_LABELS[value]}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              )}
              <FormField
                label="Jumlah"
                htmlFor="student-quantity"
                hint={classInfo ? `Maksimal ${maxQuantity} porsi.` : undefined}
              >
                <Input
                  id="student-quantity"
                  type="number"
                  min="1"
                  max={classInfo ? maxQuantity : undefined}
                  step="1"
                  inputMode="numeric"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  disabled={submitting || classLoading || !classInfo}
                />
              </FormField>
            </CardContent>
          </Card>

          <Button
            type="submit"
            loading={submitting}
            disabled={classLoading || !classInfo}
            className="w-full"
          >
            {submitting ? "Mengirim…" : "Kirim request"}
          </Button>
        </form>
      )}
    </div>
  );
}
