import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { AppAlert, ErrorState, LoadingState } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type { RequestType, StaffMember, Student } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { listStudents } from "../classes/api";
import {
  TRANSACTIONS_CLOSED_MESSAGE,
  transactionsClosedMessage,
  transactionsOpen,
} from "../menu/transaction-window";
import { useTodayMenu } from "../menu/useTodayMenu";
import { createRequest } from "../requests/api";
import { listStaff } from "../staff/api";

type Mode = "student" | "staff";
type LoadStatus = "loading" | "ready" | "error";

const STUDENT_LIMIT = 50;
const SEARCH_DEBOUNCE_MS = 300;

export function StaffRequestPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const state = location.state as { qrToken?: unknown } | null;
  const qrToken = typeof state?.qrToken === "string" ? state.qrToken : "";
  const userId = session?.user.id ?? 0;

  const [mode, setMode] = useState<Mode>("student");
  const [students, setStudents] = useState<Student[]>([]);
  const [studentStatus, setStudentStatus] = useState<LoadStatus>("loading");
  const [studentError, setStudentError] = useState<string | null>(null);
  const [otherStaff, setOtherStaff] = useState<StaffMember[]>([]);
  const [peopleStatus, setPeopleStatus] = useState<LoadStatus>("loading");
  const [peopleError, setPeopleError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [type, setType] = useState<RequestType>("PICKUP");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [requesterId, setRequesterId] = useState<number | "">("");
  const [quantity, setQuantity] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const { state: menuState, reload: reloadMenu } = useTodayMenu();

  useEffect(() => {
    if (!qrToken) navigate("/staff/qr?tab=scan", { replace: true });
  }, [navigate, qrToken]);

  useEffect(() => {
    const controller = new AbortController();
    listStaff(controller.signal)
      .then((staffList) => {
        if (controller.signal.aborted) return;
        setOtherStaff(staffList.filter((member) => member.id !== userId));
        setPeopleStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setPeopleError(errorMessage(caught));
        setPeopleStatus("error");
      });
    return () => controller.abort();
  }, [userId, reloadKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (mode !== "student") return;
    const controller = new AbortController();
    setStudentStatus("loading");
    setStudentError(null);
    listStudents({ q: debouncedQuery || undefined, limit: STUDENT_LIMIT }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setStudents(page.students);
        setStudentStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setStudentError(errorMessage(caught));
        setStudentStatus("error");
      });
    return () => controller.abort();
  }, [mode, debouncedQuery, reloadKey]);

  function retryPeople() {
    setPeopleStatus("loading");
    setPeopleError(null);
    setStudentStatus("loading");
    setStudentError(null);
    setReloadKey((key) => key + 1);
  }

  function changeMode(next: string) {
    setMode(next as Mode);
    setRequesterId("");
    setQuantity("1");
    setQuery("");
  }

  function requestErrorMessage(caught: unknown): string {
    if (caught instanceof ApiError) {
      if (caught.status === 400) {
        return caught.message.toLowerCase().includes("already been used")
          ? "QR ini sudah pernah dipakai. Minta QR baru ke pembuat QR."
          : "QR tidak valid atau sudah kedaluwarsa. Minta QR baru ke pembuat QR.";
      }
      if (caught.status === 403) return "Penerima tidak diizinkan.";
      if (caught.status === 404) return "Penerima atau menu tidak ditemukan.";
      if (caught.status === 409) {
        const message = caught.message.toLowerCase();
        if (message.includes("transactions are closed")) return TRANSACTIONS_CLOSED_MESSAGE;
        return message.includes("already waiting")
          ? "Request untuk QR ini masih menunggu persetujuan."
          : "Request tidak bisa dikirim. Coba lagi.";
      }
    }
    return errorMessage(caught);
  }

  const selectedStudent = mode === "student" && requesterId !== ""
    ? students.find((student) => student.id === requesterId)
    : undefined;
  const receiverReady = mode === "student"
    ? studentStatus === "ready" && students.length > 0
    : peopleStatus === "ready" && otherStaff.length > 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (requesterId === "") {
      toast.error(mode === "student" ? "Pilih siswa penerima." : "Pilih staff penerima.");
      return;
    }

    const qty = mode === "staff" ? 1 : Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      toast.error("Jumlah minimal 1.");
      return;
    }
    if (selectedStudent && qty > selectedStudent.class.studentCapacity) {
      toast.error(`Maksimal ${selectedStudent.class.studentCapacity} porsi.`);
      return;
    }

    setSubmitting(true);
    try {
      const request = await createRequest({ qr_token: qrToken, type, quantity: qty, requester_id: requesterId });
      navigate("/staff/qr?tab=scan", { replace: true });
      toast.success(`Request ${REQUEST_TYPE_LABELS[request.type].toLowerCase()} untuk ${request.requester.name} terkirim.`);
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
        title="Kirim request"
        description="QR berhasil dipindai. Lengkapi data penerima dan request."
        actions={<Button asChild variant="ghost" size="sm"><Link to="/staff/qr?tab=scan">Kembali ke scan</Link></Button>}
      />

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
          <CardContent>
            <Tabs value={type} onValueChange={(value) => setType(value as RequestType)}>
              <TabsList className="w-full">
                <TabsTrigger value="PICKUP" className="flex-1">Pengambilan</TabsTrigger>
                <TabsTrigger value="RETURN" className="flex-1">Pengembalian</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pilih penerima</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Tabs value={mode} onValueChange={changeMode}>
              <TabsList className="w-full">
                <TabsTrigger value="student" className="flex-1">Siswa</TabsTrigger>
                <TabsTrigger value="staff" className="flex-1">Staff lain</TabsTrigger>
              </TabsList>
            </Tabs>

            {mode === "student" ? (
              <div className="space-y-3">
                <FormField label="Cari siswa" htmlFor="student-search">
                  <Input
                    id="student-search"
                    type="text"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setRequesterId("");
                    }}
                    placeholder="Nama, username, atau email"
                    disabled={submitting}
                  />
                </FormField>

                {studentStatus === "loading" ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Mencari siswa…
                  </div>
                ) : studentStatus === "error" ? (
                  <div className="space-y-2">
                    <AppAlert>{studentError ?? "Daftar siswa gagal dimuat."}</AppAlert>
                    <Button type="button" variant="outline" onClick={retryPeople}>Coba lagi</Button>
                  </div>
                ) : (
                  <>
                    <FormField label="Siswa penerima" htmlFor="requester-student">
                      <Select
                        value={requesterId === "" ? "" : String(requesterId)}
                        onValueChange={(value) => setRequesterId(value ? Number(value) : "")}
                        disabled={submitting || students.length === 0}
                      >
                        <SelectTrigger id="requester-student" className="w-full">
                          <SelectValue placeholder="Pilih siswa" />
                        </SelectTrigger>
                        <SelectContent>
                          {students.map((student) => (
                            <SelectItem key={student.id} value={String(student.id)}>
                              {student.name} — {student.class.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>

                    {students.length === 0 ? (
                      <AppAlert tone="info">Tidak ada siswa yang cocok dengan pencarian.</AppAlert>
                    ) : null}

                    {students.length > 0 ? (
                      <FormField
                        label="Jumlah porsi"
                        htmlFor="request-quantity"
                        hint={selectedStudent ? `Kapasitas kelas ${selectedStudent.class.studentCapacity} porsi.` : undefined}
                      >
                        <Input
                          id="request-quantity"
                          type="number"
                          min="1"
                          max={selectedStudent?.class.studentCapacity}
                          step="1"
                          inputMode="numeric"
                          value={quantity}
                          onChange={(event) => setQuantity(event.target.value)}
                          disabled={submitting}
                        />
                      </FormField>
                    ) : null}
                  </>
                )}
              </div>
            ) : peopleStatus === "loading" ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Memuat daftar penerima…
              </div>
            ) : peopleStatus === "error" ? (
              <div className="space-y-2">
                <AppAlert>{peopleError ?? "Daftar penerima gagal dimuat."}</AppAlert>
                <Button type="button" variant="outline" onClick={retryPeople}>Coba lagi</Button>
              </div>
            ) : otherStaff.length === 0 ? (
              <AppAlert tone="info">Belum ada staff lain.</AppAlert>
            ) : (
              <FormField label="Staff penerima" htmlFor="requester-staff" hint="Makan staff 1 porsi.">
                <Select
                  value={requesterId === "" ? "" : String(requesterId)}
                  onValueChange={(value) => setRequesterId(value ? Number(value) : "")}
                  disabled={submitting}
                >
                  <SelectTrigger id="requester-staff" className="w-full">
                    <SelectValue placeholder="Pilih staff lain" />
                  </SelectTrigger>
                  <SelectContent>
                    {otherStaff.map((member) => (
                      <SelectItem key={member.id} value={String(member.id)}>
                        {member.name} (@{member.username})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            )}
          </CardContent>
        </Card>

          <Button type="submit" className="w-full" loading={submitting} disabled={!receiverReady || requesterId === ""}>
            {submitting ? "Mengirim…" : "Kirim request"}
          </Button>
        </form>
      )}
    </div>
  );
}
