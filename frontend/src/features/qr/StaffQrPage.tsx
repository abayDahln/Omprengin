import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../../components/PageHeader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MyQrPanel } from "./MyQrPanel";
import { ScanPanel } from "./ScanPanel";

export function StaffQrPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "scan" ? "scan" : "qr";

  return (
    <div className="space-y-6">
      <PageHeader title="QR & scan" description="Buat QR atau pindai QR staff lain." />

      <Tabs value={tab} onValueChange={(next) => setParams(next === "scan" ? { tab: "scan" } : {})}>
        <TabsList className="w-full">
          <TabsTrigger value="qr" className="flex-1">QR saya</TabsTrigger>
          <TabsTrigger value="scan" className="flex-1">Scan</TabsTrigger>
        </TabsList>
        <TabsContent value="qr" className="mt-4">
          <MyQrPanel />
        </TabsContent>
        <TabsContent value="scan" className="mt-4">
          <ScanPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
