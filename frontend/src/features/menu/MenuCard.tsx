import { assetUrl } from "../../lib/http";
import { formatNumber } from "../../lib/format";
import { formatTime } from "../../lib/dates";
import type { Menu } from "../../lib/types";
import { LogisticsBadge } from "./LogisticsBadge";

const NUTRITION = [
  { label: "Kalori", unit: "kkal", key: "calories" },
  { label: "Protein", unit: "g", key: "protein" },
  { label: "Karbohidrat", unit: "g", key: "carbohydrates" },
  { label: "Lemak", unit: "g", key: "fat" },
  { label: "Serat", unit: "g", key: "fiber" },
] as const;

export function MenuCard({ menu }: { menu: Menu }) {
  const image = assetUrl(menu.imageUrl);

  return (
    <article className="card overflow-hidden">
      {image ? (
        <div className="relative">
          <img src={image} alt="Foto menu hari ini" className="aspect-[16/9] w-full object-cover" />
          <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-ink shadow-sm backdrop-blur">
            Menu hari ini
          </span>
        </div>
      ) : null}

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <LogisticsBadge status={menu.logisticsStatus} />
          <span className="text-xs text-muted">Batas aman {formatTime(menu.safeUntil)}</span>
        </div>

        <ul className="mt-4 flex flex-wrap gap-2">
          {menu.menuItems.map((item, index) => (
            <li key={`${item}-${index}`} className="rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-800 ring-1 ring-brand-100">
              {item}
            </li>
          ))}
        </ul>

        <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {NUTRITION.map(({ label, unit, key }) => (
            <div key={key} className="rounded-2xl bg-cream px-3 py-2.5">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-0.5 text-sm font-semibold text-ink">
                {formatNumber(menu[key])} <span className="text-xs font-normal text-muted">{unit}</span>
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
          <span className="text-sm text-muted">Total produksi</span>
          <span className="text-lg font-bold text-brand-700">{formatNumber(menu.totalProduced)} <span className="text-sm font-semibold">porsi</span></span>
        </div>
      </div>
    </article>
  );
}
