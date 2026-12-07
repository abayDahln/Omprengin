-- daily_menus: replace the single menu name with an ordered dish list,
-- add fat/fiber nutrition, and drop the unused allergens column.

ALTER TABLE "daily_menus" ADD COLUMN "menu_items" TEXT[] NOT NULL DEFAULT '{}';
UPDATE "daily_menus" SET "menu_items" = ARRAY["menu_name"::text];

ALTER TABLE "daily_menus" ADD COLUMN "fat" DECIMAL(8,2) NOT NULL DEFAULT 0;
ALTER TABLE "daily_menus" ADD COLUMN "fiber" DECIMAL(8,2) NOT NULL DEFAULT 0;

ALTER TABLE "daily_menus" ALTER COLUMN "menu_items" DROP DEFAULT;
ALTER TABLE "daily_menus" ALTER COLUMN "fat" DROP DEFAULT;
ALTER TABLE "daily_menus" ALTER COLUMN "fiber" DROP DEFAULT;

ALTER TABLE "daily_menus" DROP COLUMN "menu_name";
ALTER TABLE "daily_menus" DROP COLUMN "allergens";

-- Keep the database guard in sync with the new nutrition fields.
ALTER TABLE "daily_menus" DROP CONSTRAINT "daily_menus_values_nonnegative";
ALTER TABLE "daily_menus"
  ADD CONSTRAINT "daily_menus_values_nonnegative"
  CHECK ("total_produced" >= 0 AND "calories" >= 0 AND "protein" >= 0 AND "carbohydrates" >= 0 AND "fat" >= 0 AND "fiber" >= 0);

ALTER TABLE "daily_menus"
  ADD CONSTRAINT "daily_menus_menu_items_nonempty" CHECK (cardinality("menu_items") > 0);
