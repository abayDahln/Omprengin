// First-run onboarding flag, stored per browser.
const ONBOARDING_KEY = "omprengin.onboarded";

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "1";
  } catch {
    // Storage can be blocked, so treat it as already onboarded.
    return true;
  }
}

export function markOnboardingSeen(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, "1");
  } catch {
    // Non-fatal; the intro simply reappears next visit.
  }
}
