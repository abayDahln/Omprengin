import { RecapView } from "../distributions/RecapView";

export function StaffRecapPage() {
  return (
    <RecapView
      canCloseDay
      title="Rekap harian"
      description="Rekap per kelas dan keseluruhan. Tutup hari untuk menandai ompreng yang belum kembali."
    />
  );
}
