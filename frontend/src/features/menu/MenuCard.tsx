import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { assetUrl } from "../../lib/http";
import { formatNumber } from "../../lib/format";
import type { Menu } from "../../lib/types";
import { SafeUntilCountdown } from "../../components/SafeUntilCountdown";
import { cn } from "@/lib/utils";
import { LogisticsStepper } from "./LogisticsStepper";

const NUTRITION = [
  { label: "Kalori", unit: "kkal", key: "calories" },
  { label: "Protein", unit: "g", key: "protein" },
  { label: "Karbohidrat", unit: "g", key: "carbohydrates" },
  { label: "Lemak", unit: "g", key: "fat" },
  { label: "Serat", unit: "g", key: "fiber" },
] as const;

function MenuItemList({ items }: { items: string[] }) {
  return (
    <ul className="divide-y divide-outline-variant/70">
      {items.map((item, index) => (
        <li
          key={`${item}-${index}`}
          className="flex items-center gap-3 py-3 text-sm first:pt-0 last:pb-0"
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-container text-xs font-semibold text-on-primary-container">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function MenuCard({
  menu,
  compact = false,
  showLogistics = true,
  embedded = false,
}: {
  menu: Menu;
  compact?: boolean;
  showLogistics?: boolean;
  embedded?: boolean;
}) {
  const image = assetUrl(menu.imageUrl);

  if (compact) {
    return (
      <div className="space-y-3">
        {image ? (
          <img src={image} alt="Foto menu hari ini" className="aspect-[16/9] w-full rounded-lg object-cover" />
        ) : null}
        <MenuItemList items={menu.menuItems} />
      </div>
    );
  }

  const content = (
    <>
      {image ? (
        <img
          src={image}
          alt="Foto menu hari ini"
          className={cn("aspect-[16/9] w-full object-cover", embedded && "max-h-80")}
        />
      ) : null}

      <div className="space-y-4 p-4 sm:p-5">
        {showLogistics ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Kondisi MBG</span>
              <SafeUntilCountdown safeUntil={menu.safeUntil} />
            </div>
            <LogisticsStepper status={menu.logisticsStatus} />
          </div>
        ) : null}

        <MenuItemList items={menu.menuItems} />

        <Separator />

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
          {NUTRITION.map(({ label, unit, key }) => (
            <div key={key}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">
                {formatNumber(menu[key])} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
              </dd>
            </div>
          ))}
        </dl>

        <Separator />

        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Total produksi</span>
          <span className="text-lg font-semibold tabular-nums text-primary">
            {formatNumber(menu.totalProduced)} <span className="text-sm font-medium">porsi</span>
          </span>
        </div>
      </div>
    </>
  );

  if (embedded) return <div className="min-w-0">{content}</div>;

  return <Card className="gap-0 overflow-hidden py-0">{content}</Card>;
}
