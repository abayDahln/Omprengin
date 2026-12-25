export const LOGISTICS_STATUS = {
  no_activity: "NO_ACTIVITY",
  cooking: "COOKING",
  in_transit: "IN_TRANSIT",
  arrived: "ARRIVED",
  containers_returned: "CONTAINERS_RETURNED",
};
export const LOGISTICS_STATUS_KEYS = Object.keys(LOGISTICS_STATUS);

export function serializeMenu(menu) {
  return menu && { ...menu, logisticsStatus: menu.logisticsStatus?.toLowerCase() };
}
