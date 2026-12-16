import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "../auth/auth-context";
import { QrScanner } from "../qr/QrScanner";

export function StudentScanPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const classInfo = session?.user.class ?? null;
  const [token, setToken] = useState("");

  function continueWithToken(rawToken: string) {
    const qrToken = rawToken.trim().toUpperCase();
    if (qrToken.length < 4) {
      toast.error("QR tidak valid. Coba pindai lagi.");
      return;
    }
    if (!classInfo) {
      toast.error("Akun belum terhubung ke kelas. Hubungi Staff Sekolah.");
      return;
    }
    navigate("/siswa/scan/request", { state: { qrToken } });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Scan QR" description="Pindai QR dari Staff Sekolah." />

      {!classInfo ? (
        <AppAlert>Akun belum terhubung ke kelas. Hubungi Staff Sekolah.</AppAlert>
      ) : null}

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
              placeholder="Tempel token dari QR"
              autoCapitalize="characters"
              spellCheck={false}
            />
          </FormField>

          {token.trim().length >= 4 ? (
            <Button type="button" className="w-full" onClick={() => continueWithToken(token)}>
              Lanjut
            </Button>
          ) : null}

          <QrScanner onDecode={continueWithToken} />
        </CardContent>
      </Card>
    </div>
  );
}
