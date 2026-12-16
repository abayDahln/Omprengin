import { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassManager } from "./ClassManager";
import { StudentManager } from "./StudentManager";

interface CreateAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export function StaffClassesPage() {
  const [tab, setTab] = useState<"classes" | "students">("classes");
  const [createAction, setCreateAction] = useState<CreateAction | null>(null);
  const registerCreateAction = useCallback((action: CreateAction | null) => setCreateAction(action), []);

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="md-headline-small text-[22px] sm:text-2xl">Kelas & siswa</h1>
          <p className="text-sm text-muted-foreground">Kelola kelas dan akun siswa.</p>
        </div>
        {createAction ? (
          <Button
            type="button"
            size="sm"
            className="h-10 shrink-0 px-3"
            onClick={createAction.onClick}
            disabled={createAction.disabled}
          >
            <Plus className="size-4" />
            <span className="hidden min-[380px]:inline">{createAction.label}</span>
            <span className="min-[380px]:hidden">Tambah</span>
          </Button>
        ) : null}
      </header>

      <Tabs value={tab} onValueChange={(value) => setTab(value as "classes" | "students")}>
        <TabsList className="w-full">
          <TabsTrigger value="classes" className="flex-1">Kelas</TabsTrigger>
          <TabsTrigger value="students" className="flex-1">Siswa</TabsTrigger>
        </TabsList>
        <TabsContent value="classes" className="mt-4">
          <ClassManager onCreateActionChange={registerCreateAction} />
        </TabsContent>
        <TabsContent value="students" className="mt-4">
          <StudentManager onCreateActionChange={registerCreateAction} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
