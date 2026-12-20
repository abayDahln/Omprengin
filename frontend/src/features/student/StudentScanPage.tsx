import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert, ErrorState, LoadingState } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "../auth/auth-context";
import { transactionsClosedMessage, transactionsOpen } from "../menu/transaction-window";
import { useTodayMenu } from "../menu/useTodayMenu";
import { QrScanner } from "../qr/QrScanner";
import { qrTokenErrorMessage, validateQrToken } from "../qr/api";

export function StudentScanPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const classInfo = session?.user.class ?? null;
  const [token, setToken] = useState("");
  const [checking, setChecking] = useState(false);
  const { state: menuState, reload } = useTodayMenu();

  async function continueWithToken(rawToken: string) {
    const qrToken = rawToken.trim();
    if (checking) return;
    if (!qrToken) {
      toast.error("Masukkan token QR.");
      return;
    }
    if (!classInfo) {
      toast.error("Akun belum terhubung ke kelas. Hubungi Staff Sekolah.");
      return;
    }
    setChecking(true);
    try {
      await validateQrToken(qrToken);
      navigate("/siswa/scan/request", { state: { qrToken } });
    } catch (caught) {
      toast.error(qrTokenErrorMessage(caught));
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Scan QR" description="Pindai QR dari Staff Sekolah." />

      {!classInfo ? (
        <AppAlert>Akun belum terhubung ke kelas. Hubungi Staff Sekolah.</AppAlert>
      ) : null}

      {menuState.status === "loading" ? (
        <LoadingState label="Memuat status MBG…" />
      ) : menuState.status === "error" ? (
        <ErrorState message={menuState.message ?? "Status MBG gagal dimuat."} onRetry={reload} />
      ) : !transactionsOpen(menuState.menu) ? (
        <AppAlert tone="info">{transactionsClosedMessage(menuState.menu)}</AppAlert>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pindai QR</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <FormField label="Token QR" htmlFor="student-qr-token">
              <Input
                id="student-qr-token"
                type="text"
                value={token}
                onChange={(event) => setToken(event.target.value.toUpperCase())}
                placeholder="Masukkan token"
                autoComplete="off"
                spellCheck={false}
              />
            </FormField>

            <Button type="button" className="w-full" loading={checking} onClick={() => void continueWithToken(token)}>
              Lanjut
            </Button>

            <QrScanner onDecode={(text) => void continueWithToken(text)} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
