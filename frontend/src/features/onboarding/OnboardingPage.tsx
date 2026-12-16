import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markOnboardingSeen } from "../../lib/onboarding";
import { ONBOARDING_SLIDES } from "./slides";
import { cn } from "@/lib/utils";

const SWIPE_THRESHOLD = 48;
const SLIDE_MOTION =
  "transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";

/**
 * First-run intro shown before login. Only the photos slide; the card copy
 * updates in place. Arrow keys and Escape still work on desktop.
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
      className="flex h-dvh w-full touch-pan-y flex-col overflow-hidden bg-background"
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
              className="h-full w-full shrink-0 bg-background"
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

      <div className="flex min-h-[37dvh] shrink-0 flex-col rounded-t-2xl bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] pt-8 sm:px-8">
          <div className="flex flex-1 flex-col justify-center text-center">
            <h1 className="text-lg font-semibold uppercase tracking-[0.1em] sm:text-xl">
              {slide.title}
            </h1>
            <p className="mx-auto mt-2.5 max-w-sm text-sm text-primary-foreground/75">
              {slide.description}
            </p>
          </div>

          <div className="mt-5 flex justify-center gap-1.5" role="group" aria-label="Pilih slide">
            {ONBOARDING_SLIDES.map((item, slideIndex) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setIndex(slideIndex)}
                aria-label={`Slide ${slideIndex + 1}: ${item.title}`}
                aria-current={slideIndex === index ? "true" : undefined}
                className="grid h-6 place-items-center rounded-full px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-all duration-300",
                    slideIndex === index ? "w-6 bg-primary-foreground" : "w-1.5 bg-primary-foreground/30",
                  )}
                />
              </button>
            ))}
          </div>

          <div className="mt-auto flex items-center justify-between gap-4 pt-6">
            <Button
              type="button"
              variant="ghost"
              onClick={finish}
              className="text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              Lewati
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={next}
              size={isLast ? "lg" : "icon-lg"}
              className={cn("bg-background text-primary hover:bg-background/90", isLast ? "px-6" : "rounded-full")}
            >
              {isLast ? "Mulai" : <ArrowRight className="size-5" />}
              {!isLast ? <span className="sr-only">Lanjut</span> : null}
            </Button>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Slide {index + 1} dari {ONBOARDING_SLIDES.length}: {slide.title}
      </p>
    </div>
  );
}
