-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('siswa', 'pengawas', 'admin_dapur');

-- CreateEnum
CREATE TYPE "enrollment_status" AS ENUM ('aktif', 'lulus', 'pindah');

-- CreateEnum
CREATE TYPE "qr_session_type" AS ENUM ('pengambilan', 'pengembalian');

-- CreateEnum
CREATE TYPE "distribution_action" AS ENUM ('ambil', 'kembali');

-- CreateEnum
CREATE TYPE "distribution_status" AS ENUM ('belum_diambil', 'sebagian', 'terpenuhi', 'dikembalikan', 'selisih');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'siswa',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classes" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "grade_level" INTEGER NOT NULL,
    "academic_year" VARCHAR(20) NOT NULL,
    "student_capacity" INTEGER NOT NULL,

    CONSTRAINT "classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_enrollments" (
    "id" SERIAL NOT NULL,
    "class_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "status" "enrollment_status" NOT NULL DEFAULT 'aktif',

    CONSTRAINT "class_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_menus" (
    "id" SERIAL NOT NULL,
    "created_by" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "menu_name" VARCHAR(180) NOT NULL,
    "total_produced" INTEGER NOT NULL,
    "calories" DECIMAL(8,2) NOT NULL,
    "protein" DECIMAL(8,2) NOT NULL,
    "carbohydrates" DECIMAL(8,2) NOT NULL,
    "allergens" TEXT,
    "safe_until" TIMESTAMPTZ(6) NOT NULL,
    "image_url" TEXT,

    CONSTRAINT "daily_menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qr_sessions" (
    "id" SERIAL NOT NULL,
    "generated_by" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "type" "qr_session_type" NOT NULL,
    "qr_token" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "qr_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distributions" (
    "id" SERIAL NOT NULL,
    "class_id" INTEGER NOT NULL,
    "menu_id" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "total_picked_up" INTEGER NOT NULL DEFAULT 0,
    "total_returned" INTEGER NOT NULL DEFAULT 0,
    "status" "distribution_status" NOT NULL DEFAULT 'belum_diambil',

    CONSTRAINT "distributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distribution_logs" (
    "id" SERIAL NOT NULL,
    "distribution_id" INTEGER NOT NULL,
    "qr_session_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "action_type" "distribution_action" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "recorded_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "distribution_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "classes_academic_year_grade_level_idx" ON "classes"("academic_year", "grade_level");

-- CreateIndex
CREATE INDEX "class_enrollments_user_id_status_idx" ON "class_enrollments"("user_id", "status");

-- CreateIndex
CREATE INDEX "class_enrollments_class_id_status_idx" ON "class_enrollments"("class_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "class_enrollments_class_id_user_id_key" ON "class_enrollments"("class_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "daily_menus_date_key" ON "daily_menus"("date");

-- CreateIndex
CREATE INDEX "daily_menus_date_idx" ON "daily_menus"("date");

-- CreateIndex
CREATE UNIQUE INDEX "qr_sessions_qr_token_key" ON "qr_sessions"("qr_token");

-- CreateIndex
CREATE INDEX "qr_sessions_date_type_expires_at_idx" ON "qr_sessions"("date", "type", "expires_at");

-- CreateIndex
CREATE INDEX "distributions_date_status_idx" ON "distributions"("date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "distributions_class_id_date_key" ON "distributions"("class_id", "date");

-- CreateIndex
CREATE INDEX "distribution_logs_distribution_id_recorded_at_idx" ON "distribution_logs"("distribution_id", "recorded_at");

-- CreateIndex
CREATE INDEX "distribution_logs_user_id_recorded_at_idx" ON "distribution_logs"("user_id", "recorded_at");

-- AddForeignKey
ALTER TABLE "class_enrollments" ADD CONSTRAINT "class_enrollments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_enrollments" ADD CONSTRAINT "class_enrollments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_menus" ADD CONSTRAINT "daily_menus_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qr_sessions" ADD CONSTRAINT "qr_sessions_generated_by_fkey" FOREIGN KEY ("generated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributions" ADD CONSTRAINT "distributions_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "daily_menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_logs" ADD CONSTRAINT "distribution_logs_distribution_id_fkey" FOREIGN KEY ("distribution_id") REFERENCES "distributions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_logs" ADD CONSTRAINT "distribution_logs_qr_session_id_fkey" FOREIGN KEY ("qr_session_id") REFERENCES "qr_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distribution_logs" ADD CONSTRAINT "distribution_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
