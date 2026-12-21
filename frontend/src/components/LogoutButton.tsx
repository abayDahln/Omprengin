import { useState, type ComponentProps } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "../features/auth/auth-context";

type LogoutButtonProps = Omit<ComponentProps<typeof Button>, "onClick" | "children" | "type"> & {
  label?: string;
  showIcon?: boolean;
};

export function LogoutButton({ label = "Keluar", showIcon = true, variant = "ghost", ...props }: LogoutButtonProps) {
  const { logout } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <>
      <Button type="button" variant={variant} onClick={() => setConfirming(true)} {...props}>
        {showIcon ? <LogOut className="size-4.5" /> : null}
        {label}
      </Button>

      <Dialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open && !loggingOut) setConfirming(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keluar dari akun?</DialogTitle>
            <DialogDescription>Anda akan keluar dari akun ini.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)} disabled={loggingOut}>
              Batal
            </Button>
            <Button type="button" variant="destructive" onClick={() => void handleLogout()} loading={loggingOut}>
              Keluar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
