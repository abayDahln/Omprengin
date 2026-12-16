import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { RequestType } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { createRequest } from "../requests/api";

export function StudentRequestPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const state = location.state as { qrToken?: unknown } | null;
  const qrToken = typeof state?.qrToken === "string" ? state.qrToken : "";
  const classInfo = session?.user.class ?? null;
  const [type, setType] = useState<RequestType>("PICKUP");
  const [quantity, setQuantity] = useState("1");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!qrToken) navigate("/siswa/scan", { replace: true });
  }, [navigate, qrToken]);

  function requestErrorMessage(caught: unknown): string {
    if (caught instanceof ApiError) {
      if (caught.status === 401) return "QR tidak valid atau kedaluwarsa. Minta QR baru ke Staff Sekolah.";
      if (caught.status === 404) return "Menu belum tersedia. Coba lagi nanti.";
      if (caught.status === 409) {
        return caught.message.toLowerCase().includes("already waiting")
          ? "Request untuk QR ini masih menunggu persetujuan."
          : "Request tidak dapat dikirim. Coba lagi.";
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
    if (classInfo && qty > classInfo.studentCapacity) {
      toast.error(`Jumlah tidak boleh melebihi kapasitas kelas (${classInfo.studentCapacity} porsi).`);
      return;
    }

    setSubmitting(true);
    try {
      const request = await createRequest({ qr_token: qrToken, type, quantity: qty });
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

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detail request</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs value={type} onValueChange={(value) => setType(value as RequestType)}>
              <TabsList className="w-full">
                <TabsTrigger value="PICKUP" className="flex-1">Pengambilan</TabsTrigger>
                <TabsTrigger value="RETURN" className="flex-1">Pengembalian</TabsTrigger>
              </TabsList>
            </Tabs>
            <FormField
              label="Jumlah"
              htmlFor="student-quantity"
              hint={classInfo ? `Maksimal ${classInfo.studentCapacity} porsi.` : undefined}
            >
              <Input
                id="student-quantity"
                type="number"
                min="1"
                max={classInfo?.studentCapacity}
                step="1"
                inputMode="numeric"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                disabled={submitting || !classInfo}
              />
            </FormField>
          </CardContent>
        </Card>

        <Button type="submit" loading={submitting} disabled={!classInfo} className="w-full">
          {submitting ? "Mengirim…" : "Kirim request"}
        </Button>
      </form>
    </div>
  );
}
