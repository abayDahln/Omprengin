import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { useNavigate } from "react-router-dom";
import { markOnboardingSeen } from "../../lib/onboarding";
import { ONBOARDING_SLIDES } from "./slides";

const SWIPE_THRESHOLD = 48;
const SLIDE_MOTION =
  "transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";

/**
 * First-run intro shown before login. The photo and the card copy slide in
 * sync, while the blue card and its controls stay in place. Arrow keys and
 * Escape still work on desktop.
 */
export function OnboardingPage() {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const slide = ONBOARDING_SLIDES[index];
  const isLast = index === ONBOARDING_SLIDES.length - 1;
  const track = { transform: `translateX(-${index * 100}%)` };

  const finish = useCallback(() => {
    markOnboardingSeen();
    // RedirectIfAuthed sends an already signed-in user to their role home.
    navigate("/login", { replace: true });
  }, [navigate]);

  const next = useCallback(() => {
    if (isLast) {
      finish();
      return;
    }
    setIndex((current) => current + 1);
  }, [finish, isLast]);

  const previous = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
  }, []);

  // Desktop convenience: arrows move between slides, Escape skips the intro.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        previous();
      } else if (event.key === "Escape") {
        finish();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [finish, next, previous]);

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null) return;
    const delta = (event.changedTouches[0]?.clientX ?? start) - start;
    if (Math.abs(delta) < SWIPE_THRESHOLD) return;
    if (delta < 0) next();
    else previous();
  }

  return (
    <div
      className="flex h-dvh w-full touch-pan-y flex-col overflow-hidden bg-white"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className={`flex h-full w-full ${SLIDE_MOTION}`} style={track}>
          {ONBOARDING_SLIDES.map((item, slideIndex) => (
            <div
              key={item.key}
              aria-hidden={slideIndex !== index}
              inert={slideIndex !== index}
              className="h-full w-full shrink-0 bg-white"
            >
              <img
                src={item.image}
                alt={item.imageAlt}
                draggable={false}
                className="h-full w-full object-contain"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-h-[37dvh] shrink-0 flex-col rounded-t-[2rem] bg-brand-600 shadow-[0_-18px_40px_-28px_rgba(2,32,77,0.45)]">
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] pt-7 sm:px-8">
          <div className="overflow-hidden">
            <div className={`flex ${SLIDE_MOTION}`} style={track}>
              {ONBOARDING_SLIDES.map((item, slideIndex) => (
                <div
                  key={item.key}
                  aria-hidden={slideIndex !== index}
                  inert={slideIndex !== index}
                  className="w-full shrink-0 text-center"
                >
                  <h1 className="font-display text-lg font-bold uppercase tracking-[0.1em] text-white">
                    {item.title}
                  </h1>
                  <p className="mx-auto mt-2.5 max-w-sm text-sm leading-relaxed text-white/75">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex justify-center gap-1.5" role="group" aria-label="Pilih slide">
            {ONBOARDING_SLIDES.map((item, slideIndex) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setIndex(slideIndex)}
                aria-label={`Slide ${slideIndex + 1}: ${item.title}`}
                aria-current={slideIndex === index ? "true" : undefined}
                className="grid h-6 place-items-center rounded-full px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    slideIndex === index ? "w-6 bg-white" : "w-1.5 bg-white/30"
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="mt-auto flex items-center justify-between gap-4 pt-6">
            <button
              type="button"
              onClick={finish}
              className="-ml-2 inline-flex h-11 items-center rounded-full px-2 text-sm font-semibold text-white/70 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Lewati
            </button>
            <button
              type="button"
              onClick={next}
              className="grid size-12 place-items-center rounded-full bg-white text-brand-600 shadow-float transition hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
              <span className="sr-only">{isLast ? "Mulai" : "Lanjut"}</span>
            </button>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Slide {index + 1} dari {ONBOARDING_SLIDES.length}: {slide.title}
      </p>
    </div>
  );
}
