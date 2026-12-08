import { RecapView } from "../distributions/RecapView";

export function AdminRecapPage() {
  return (
    <RecapView
      title="Rekap distribusi"
      description="Rekap read-only, termasuk makan staff. Penutupan hari dilakukan Staff Sekolah."
    />
  );
}
