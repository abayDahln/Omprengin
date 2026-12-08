const NUMBER_FORMAT = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

export function formatNumber(value: number | string): string {
  return NUMBER_FORMAT.format(Number(value) || 0);
}
