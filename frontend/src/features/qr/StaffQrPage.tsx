import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert, ErrorState, LoadingState } from "../../components/feedback";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { transactionsClosedMessage, transactionsOpen } from "../menu/transaction-window";
import { useTodayMenu } from "../menu/useTodayMenu";
import { MyQrPanel } from "./MyQrPanel";
import { ScanPanel } from "./ScanPanel";

export function StaffQrPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "scan" ? "scan" : "qr";
  const { state: menuState, reload } = useTodayMenu();

  return (
    <div className="space-y-6">
      <PageHeader title="QR & scan" description="Buat QR atau pindai QR staff lain." />

      {menuState.status === "loading" ? (
        <LoadingState label="Memuat status MBG…" />
      ) : menuState.status === "error" ? (
        <ErrorState message={menuState.message ?? "Status MBG gagal dimuat."} onRetry={reload} />
      ) : !transactionsOpen(menuState.menu) ? (
        <AppAlert tone="info">{transactionsClosedMessage(menuState.menu)}</AppAlert>
      ) : (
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
      )}
    </div>
  );
}
