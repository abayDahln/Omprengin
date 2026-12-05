import { AppError } from "./errors.js";

/** Roles that receive meals but have no class: they record their own single container. */
export const PERSONAL_ROLES = ["TEACHER", "STAFF"];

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

/**
 * Returns the student's single ACTIVE enrollment (with its class).
 * A partial unique index guarantees at most one, so findFirst is exact.
 */
export async function activeEnrollmentFor(db, userId) {
  const enrollment = await db.classEnrollment.findFirst({
    where: { userId, status: "ACTIVE" },
    include: { class: true },
  });
  if (!enrollment) throw new AppError(403, "The student has no active class.");
  return enrollment;
}
