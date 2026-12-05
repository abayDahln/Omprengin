-- Return flow: partial returns are no longer a discrepancy until the supervisor closes the day.
ALTER TYPE "distribution_status" ADD VALUE 'sebagian_dikembalikan';

-- daily_menus.date is already covered by daily_menus_date_key (unique).
DROP INDEX "daily_menus_date_idx";

-- A student can have at most one active enrollment.
CREATE UNIQUE INDEX "class_enrollments_one_active_per_user" ON "class_enrollments"("user_id") WHERE (status = 'aktif');

-- Last line of defense for business rules that the API already validates.
ALTER TABLE "classes"
  ADD CONSTRAINT "classes_student_capacity_positive" CHECK ("student_capacity" > 0),
  ADD CONSTRAINT "classes_grade_level_positive" CHECK ("grade_level" > 0);

ALTER TABLE "daily_menus"
  ADD CONSTRAINT "daily_menus_values_nonnegative"
  CHECK ("total_produced" >= 0 AND "calories" >= 0 AND "protein" >= 0 AND "carbohydrates" >= 0);

ALTER TABLE "distributions"
  ADD CONSTRAINT "distributions_totals_valid"
  CHECK ("total_picked_up" >= 0 AND "total_returned" >= 0 AND "total_returned" <= "total_picked_up");

ALTER TABLE "distribution_logs"
  ADD CONSTRAINT "distribution_logs_quantity_positive" CHECK ("quantity" > 0);
