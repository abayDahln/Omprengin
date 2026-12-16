import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { QrScanner } from "./QrScanner";

export function ScanPanel() {
  const navigate = useNavigate();
  const [token, setToken] = useState("");

  function continueWithToken(rawToken: string) {
    const qrToken = rawToken.trim().toUpperCase();
    if (qrToken.length < 4) {
      toast.error("QR tidak valid. Coba pindai lagi.");
      return;
    }
    navigate("/staff/request", { state: { qrToken } });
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
  );
}
