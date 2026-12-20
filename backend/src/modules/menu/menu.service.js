import { prisma } from "../../config/database.js";
import { AppError } from "../../utils/errors.js";
import { jakartaStartOfDay, jakartaToday, parseDateOnly } from "../../utils/date.js";
import { LOGISTICS_STATUS, serializeMenu } from "../../utils/domain.js";
import { removeMenuImage, saveMenuImage } from "../../utils/menu-images.js";
import { notifyRequestsChanged } from "../request/request-events.js";
import { closeTransactions } from "./transaction-window.js";

const MENU_FIELDS = {
  id: true, date: true, menuItems: true, totalProduced: true, calories: true,
  protein: true, carbohydrates: true, fat: true, fiber: true, safeUntil: true, imageUrl: true,
  logisticsStatus: true,
};

/** Admin editor loads one date at a time; 404 means "no menu yet" for that date. */
export async function getMenuByDate(dateInput) {
  const menu = await prisma.dailyMenu.findFirst({
    where: { date: parseDateOnly(dateInput), deletedAt: null },
    select: MENU_FIELDS,
  });
  if (!menu) throw new AppError(404, "No menu exists for that date.");
  return serializeMenu(menu);
}

export async function getTodayMenu() {
  const menu = await prisma.dailyMenu.findFirst({
    where: { date: parseDateOnly(jakartaToday()), deletedAt: null },
    select: MENU_FIELDS,
  });
  if (!menu) throw new AppError(404, "Today's menu is not available yet.");
  return serializeMenu(menu);
}

/** Menu history for the admin list, newest first. An empty range means every menu. */
export async function listMenus({ from, to, limit }) {
  const where = {
    deletedAt: null,
    ...(from || to
      ? {
          date: {
            ...(from ? { gte: parseDateOnly(from) } : {}),
            ...(to ? { lte: parseDateOnly(to) } : {}),
          },
        }
      : {}),
  };

  const menus = await prisma.dailyMenu.findMany({
    where,
    orderBy: { date: "desc" },
    take: limit,
    select: MENU_FIELDS,
  });
  return menus.map(serializeMenu);
}

/**
 * Creates or updates the menu for a date. Omitting image_url keeps the current image
 * (e.g. one uploaded via POST /:id/image); null removes it; a URL replaces it.
 */
export async function upsertMenu(input, userId) {
  const date = parseDateOnly(input.date);
  const safeUntil = new Date(input.safe_until);
  // The deadline must fall after the menu day begins in Jakarta time.
  if (safeUntil <= jakartaStartOfDay(input.date)) {
    throw new AppError(400, "safe_until must be later than the start of the menu date in Asia/Jakarta.");
  }

  const values = {
    menuItems: input.menu_items,
    totalProduced: input.total_produced,
    calories: input.calories,
    protein: input.protein,
    carbohydrates: input.carbohydrates,
    fat: input.fat,
    fiber: input.fiber,
    safeUntil,
  };
  if (input.image_url !== undefined) values.imageUrl = input.image_url;
  const logisticsStatus = input.logistics_status && LOGISTICS_STATUS[input.logistics_status];

  const { menu, previousImage } = await prisma.$transaction(async (tx) => {
    // Lock the menu row so an approval cannot read the old total while it is being lowered.
    const [existing] = await tx.$queryRaw`SELECT id FROM daily_menus WHERE date = ${date}::date FOR UPDATE`;
    if (existing) {
      const aggregate = await tx.distribution.aggregate({
        where: { date },
        _sum: { totalPickedUp: true },
      });
      const pickedUp = aggregate._sum.totalPickedUp ?? 0;
      if (input.total_produced < pickedUp) {
        throw new AppError(409, `total_produced cannot be lower than the ${pickedUp} portions already picked up.`);
      }
    }

    const previous = input.image_url !== undefined
      ? await tx.dailyMenu.findUnique({ where: { date }, select: { imageUrl: true } })
      : null;
    const saved = await tx.dailyMenu.upsert({
      where: { date },
      // createdBy records the original author and is never overwritten on update.
      create: { ...values, createdBy: userId, date, logisticsStatus: logisticsStatus ?? "NO_ACTIVITY" },
      // Re-saving a date restores a soft-deleted menu (deletedAt cleared).
      update: { ...values, deletedAt: null, ...(logisticsStatus ? { logisticsStatus } : {}) },
      select: MENU_FIELDS,
    });
    if (saved.logisticsStatus !== "ARRIVED") await closeTransactions(tx, date);
    return { menu: saved, previousImage: previous?.imageUrl };
  });
  if (menu.logisticsStatus !== "ARRIVED") notifyRequestsChanged();
  if (previousImage !== menu.imageUrl) await removeMenuImage(previousImage);
  return serializeMenu(menu);
}

export async function updateMenuLogistics(id, status) {
  const next = LOGISTICS_STATUS[status];
  const menu = await prisma.$transaction(async (tx) => {
    // Lock the menu row first, matching the approve/create transaction order.
    // A missing row surfaces as Prisma P2025, which the error handler maps to 404.
    await tx.$queryRaw`SELECT id FROM daily_menus WHERE id = ${id} FOR UPDATE`;
    const updated = await tx.dailyMenu.update({
      where: { id },
      data: { logisticsStatus: next },
      select: MENU_FIELDS,
    });
    if (next !== "ARRIVED") await closeTransactions(tx, updated.date);
    return updated;
  });
  if (next !== "ARRIVED") notifyRequestsChanged();
  return serializeMenu(menu);
}

/**
 * Replaces the menu image with an uploaded file. The row is locked so concurrent
 * uploads cannot leak or delete the wrong file.
 */
export async function uploadMenuImage(id, buffer) {
  const imageUrl = await saveMenuImage(buffer);

  let result;
  try {
    result = await setMenuImage(id, imageUrl);
  } catch (error) {
    await removeMenuImage(imageUrl); // the menu was not updated, so the new file is unused
    throw error;
  }
  await removeMenuImage(result.previousImage);
  return serializeMenu(result.menu);
}

export async function deleteMenuImage(id) {
  const { menu, previousImage } = await setMenuImage(id, null);
  await removeMenuImage(previousImage);
  return serializeMenu(menu);
}

/**
 * Soft-deletes a menu: the row is kept as an audit record and only hidden from the
 * app (today, editor, history). Saving the same date again restores it. The image
 * file is kept so a restored menu still shows its photo.
 */
export async function deleteMenu(id) {
  // A missing row surfaces as Prisma P2025, which the error handler maps to 404.
  await prisma.dailyMenu.update({ where: { id }, data: { deletedAt: new Date() } });
}

async function setMenuImage(id, imageUrl) {
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw`SELECT image_url FROM daily_menus WHERE id = ${id} FOR UPDATE`;
    if (!row) throw new AppError(404, "Menu not found.");
    const menu = await tx.dailyMenu.update({ where: { id }, data: { imageUrl }, select: MENU_FIELDS });
    return { menu, previousImage: row.image_url };
  });
}
