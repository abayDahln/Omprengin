import { prisma } from "../../config/database.js";
import { AppError } from "../../utils/errors.js";
import { jakartaStartOfDay, jakartaToday, parseDateOnly } from "../../utils/date.js";
import { LOGISTICS_STATUS, serializeMenu } from "../../utils/domain.js";
import { removeMenuImage, saveMenuImage } from "../../utils/menu-images.js";

const MENU_FIELDS = {
  id: true, date: true, menuName: true, totalProduced: true, calories: true,
  protein: true, carbohydrates: true, allergens: true, safeUntil: true, imageUrl: true,
  logisticsStatus: true,
};

export async function getTodayMenu() {
  const menu = await prisma.dailyMenu.findUnique({
    where: { date: parseDateOnly(jakartaToday()) },
    select: MENU_FIELDS,
  });
  if (!menu) throw new AppError(404, "Today's menu is not available yet.");
  return serializeMenu(menu);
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
    menuName: input.menu_name,
    totalProduced: input.total_produced,
    calories: input.calories,
    protein: input.protein,
    carbohydrates: input.carbohydrates,
    allergens: input.allergens ?? null,
    safeUntil,
  };
  if (input.image_url !== undefined) values.imageUrl = input.image_url;
  const logisticsStatus = input.logistics_status && LOGISTICS_STATUS[input.logistics_status];

  const { menu, previousImage } = await prisma.$transaction(async (tx) => {
    const previous = input.image_url !== undefined
      ? await tx.dailyMenu.findUnique({ where: { date }, select: { imageUrl: true } })
      : null;
    const saved = await tx.dailyMenu.upsert({
      where: { date },
      // createdBy records the original author and is never overwritten on update.
      create: { ...values, createdBy: userId, date, logisticsStatus: logisticsStatus ?? "NO_ACTIVITY" },
      update: { ...values, ...(logisticsStatus ? { logisticsStatus } : {}) },
      select: MENU_FIELDS,
    });
    return { menu: saved, previousImage: previous?.imageUrl };
  });
  if (previousImage !== menu.imageUrl) await removeMenuImage(previousImage);
  return serializeMenu(menu);
}

export async function updateMenuLogistics(id, status) {
  // A missing row surfaces as Prisma P2025, which the error handler maps to 404.
  const menu = await prisma.dailyMenu.update({
    where: { id },
    data: { logisticsStatus: LOGISTICS_STATUS[status] },
    select: MENU_FIELDS,
  });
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

async function setMenuImage(id, imageUrl) {
  return prisma.$transaction(async (tx) => {
    const [row] = await tx.$queryRaw`SELECT image_url FROM daily_menus WHERE id = ${id} FOR UPDATE`;
    if (!row) throw new AppError(404, "Menu not found.");
    const menu = await tx.dailyMenu.update({ where: { id }, data: { imageUrl }, select: MENU_FIELDS });
    return { menu, previousImage: row.image_url };
  });
}
