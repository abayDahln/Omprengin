/**
 * First-run onboarding flag. It lives in localStorage, so a fresh install (new
 * origin storage) and "clear site data" both show the intro again, while a
 * normal reload does not.
 */
const ONBOARDING_KEY = "omprengin.onboarded";

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "1";
  } catch {
    // Storage can be blocked (private mode, hardened browser). Skipping the intro
    // is better than trapping the user in a screen that can never be dismissed.
    return true;
  }
}

export function markOnboardingSeen(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch {
    // Non-fatal: the intro simply appears again on the next visit.
  }
}
