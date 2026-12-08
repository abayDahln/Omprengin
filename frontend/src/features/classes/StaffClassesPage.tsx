import { useState } from "react";
import { ClassManager } from "./ClassManager";
import { StudentManager } from "./StudentManager";

export function StaffClassesPage() {
  const [tab, setTab] = useState<"classes" | "students">("classes");

  return (
    <div>
      <header>
        <h1 className="page-title">Kelas & siswa</h1>
        <p className="page-subtitle">Kelola kelas dan akun siswa tanpa menghapus data.</p>
      </header>

      <div className="mt-5 flex gap-1 rounded-full bg-brand-50 p-1">
        <button
          type="button"
          onClick={() => setTab("classes")}
          className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${
            tab === "classes" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          Kelas
        </button>
        <button
          type="button"
          onClick={() => setTab("students")}
          className={`h-10 flex-1 rounded-full text-sm font-semibold transition ${
            tab === "students" ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"
          }`}
        >
          Siswa
        </button>
      </div>

      <div className="mt-4">
        {tab === "classes" ? <ClassManager /> : <StudentManager />}
      </div>
    </div>
  );
}
