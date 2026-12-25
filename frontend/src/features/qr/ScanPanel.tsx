import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { QrScanner } from "./QrScanner";
import { qrTokenErrorMessage, validateQrToken } from "./api";

export function ScanPanel() {
  const navigate = useNavigate();
  const [token, setToken] = useState("");
  const [checking, setChecking] = useState(false);

  async function continueWithToken(rawToken: string) {
    const qrToken = rawToken.trim();
    if (checking) return;
    if (!qrToken) {
      toast.error("Masukkan token QR.");
      return;
    }
    setChecking(true);
    try {
      const { owner } = await validateQrToken(qrToken);
          navigate("/staff/request", { state: { qrToken, owner } });
    } catch (caught) {
      toast.error(qrTokenErrorMessage(caught));
    } finally {
      setChecking(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pindai QR staff lain</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <FormField label="Token QR" htmlFor="qr-token">
          <Input
            id="qr-token"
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
  );
}
