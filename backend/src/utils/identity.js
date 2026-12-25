import { z } from "zod";

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;

export const usernameField = z.string()
  .trim()
  .toLowerCase()
  .pipe(z.string()
    .min(USERNAME_MIN_LENGTH)
    .max(USERNAME_MAX_LENGTH)
    .regex(
      USERNAME_PATTERN,
      "Use 3-30 lowercase letters, numbers, dots, underscores, or hyphens, starting and ending with a letter or number.",
    ));

export const emailField = z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254));

export const nullableEmailField = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  emailField.nullable().optional(),
);
