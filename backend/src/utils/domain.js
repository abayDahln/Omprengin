/** API (lowercase) <-> Prisma enum mapping for menu logistics status. */
export const LOGISTICS_STATUS = {
  no_activity: "NO_ACTIVITY",
  cooking: "COOKING",
  in_transit: "IN_TRANSIT",
  arrived: "ARRIVED",
  containers_returned: "CONTAINERS_RETURNED",
};
export const LOGISTICS_STATUS_KEYS = Object.keys(LOGISTICS_STATUS);

/** Serializes any object with a Prisma logisticsStatus to the lowercase API form. */
export function serializeMenu(menu) {
  return menu && { ...menu, logisticsStatus: menu.logisticsStatus?.toLowerCase() };
}
