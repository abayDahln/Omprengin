import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { markOnboardingSeen } from "../../lib/onboarding";
import { ONBOARDING_SLIDES } from "./slides";
import { cn } from "@/lib/utils";

const SWIPE_THRESHOLD = 48;
const SLIDE_MOTION =
  "transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
const STEP_LABEL = String(ONBOARDING_SLIDES.length).padStart(2, "0");

/**
 * First-run intro shown before login. On mobile the photo sits above a bottom
 * sheet; from `lg` up it becomes a split layout with the photo on the left and
 * the copy panel on the right. Only the photos slide; the card copy updates in
 * place. Arrow keys, Escape, swipe and on-screen arrows all navigate.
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

  // Keyboard convenience: arrows move between slides, Escape skips the intro.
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
      className="flex h-dvh w-full touch-pan-y flex-col overflow-hidden bg-background lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(28rem,0.95fr)] xl:grid-cols-[minmax(0,1.2fr)_minmax(30rem,0.8fr)]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <section className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-white lg:h-full lg:bg-linear-to-br lg:from-brand-50 lg:via-white lg:to-brand-100">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 hidden size-72 rounded-full bg-brand-200/50 blur-3xl lg:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-16 hidden size-80 rounded-full bg-brand-300/40 blur-3xl lg:block"
        />

        <div className="h-full w-full overflow-hidden">
          <div className={`flex h-full w-full ${SLIDE_MOTION}`} style={track}>
            {ONBOARDING_SLIDES.map((item, slideIndex) => (
              <div
                key={item.key}
                aria-hidden={slideIndex !== index}
                inert={slideIndex !== index}
                className="flex h-full w-full shrink-0 items-center justify-center lg:p-14 xl:p-20"
              >
                <img
                  src={item.image}
                  alt={item.imageAlt}
                  draggable={false}
                  className="h-full w-full object-contain select-none lg:h-auto lg:max-h-full lg:w-auto lg:max-w-full lg:rounded-4xl lg:bg-white lg:shadow-elevation-4"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Desktop-only carousel arrows; mobile uses swipe and the dot buttons. */}
        <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 items-center gap-1 rounded-full border border-outline-variant/60 bg-white/85 p-1.5 shadow-elevation-2 backdrop-blur lg:flex">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={previous}
            disabled={index === 0}
            aria-label="Slide sebelumnya"
            className="size-10 text-on-surface hover:bg-primary/8"
          >
            <ChevronLeft className="size-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={next}
            disabled={isLast}
            aria-label="Slide berikutnya"
            className="size-10 text-on-surface hover:bg-primary/8"
          >
            <ChevronRight className="size-5" />
          </Button>
        </div>
      </section>

      <section className="relative flex min-h-[37dvh] shrink-0 flex-col overflow-hidden rounded-t-xl bg-primary text-primary-foreground lg:h-full lg:min-h-0 lg:rounded-none">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-16 -top-16 size-48 rounded-full bg-primary-foreground/5 lg:-right-24 lg:-top-24 lg:size-80" />
          <div className="absolute -bottom-24 -left-14 size-48 rounded-full border border-primary-foreground/10 lg:-bottom-32 lg:-left-20 lg:size-72" />
          <div className="absolute right-12 top-1/2 hidden size-16 rounded-full bg-primary-foreground/10 lg:block" />
        </div>

        <div className="relative mx-auto flex w-full max-w-xl flex-1 flex-col px-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] pt-8 sm:px-8 lg:max-w-lg lg:px-12 lg:pb-12 lg:pt-12 xl:px-16">
          <div className="hidden items-center gap-2.5 lg:flex">
            <span className="grid size-9 place-items-center rounded-lg bg-primary-foreground/15">
              <Utensils className="size-4.5" aria-hidden="true" />
            </span>
            <span className="text-base font-semibold tracking-tight">Omprengin</span>
          </div>

          <div className="flex flex-1 flex-col justify-center text-center lg:text-left">
            <div className="mb-4 flex items-center justify-center gap-2 lg:hidden">
              <span className="grid size-7 place-items-center rounded-lg bg-primary-foreground/15">
                <Utensils className="size-3.5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold tracking-tight">Omprengin</span>
            </div>
            <div
              key={slide.key}
              className="animate-in fade-in-0 slide-in-from-bottom-2 duration-300 motion-reduce:animate-none"
            >
              <p className="hidden text-xs font-medium uppercase tracking-[0.2em] text-primary-foreground/60 lg:block">
                {String(index + 1).padStart(2, "0")} / {STEP_LABEL}
              </p>
              <h1 className="text-xl font-semibold uppercase tracking-[0.08em] sm:text-2xl lg:mt-4 lg:text-3xl lg:leading-tight lg:tracking-[0.06em] xl:text-4xl">
                {slide.title}
              </h1>
              <p className="mx-auto mt-2.5 max-w-sm text-sm leading-relaxed text-primary-foreground/80 lg:mx-0 lg:mt-4 lg:max-w-md lg:text-base">
                {slide.description}
              </p>
            </div>
          </div>

          <div
            className="mt-5 flex justify-center gap-1.5 lg:mt-0 lg:justify-start"
            role="group"
            aria-label="Pilih slide"
          >
            {ONBOARDING_SLIDES.map((item, slideIndex) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setIndex(slideIndex)}
                aria-label={`Slide ${slideIndex + 1}: ${item.title}`}
                aria-current={slideIndex === index ? "true" : undefined}
                className="relative grid h-6 place-items-center rounded-full px-0.5 after:absolute after:-inset-x-1.5 after:-inset-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-foreground"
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

          <div className="mt-auto flex items-center justify-between gap-4 pt-6 lg:mt-8 lg:pt-0">
            <Button
              type="button"
              variant="ghost"
              onClick={finish}
              className="-ml-4 h-12 px-4 text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              Lewati
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={next}
              size={isLast ? "lg" : "icon-lg"}
              className={cn(
                "bg-background text-primary hover:bg-background/90",
                isLast ? "px-6" : "rounded-full lg:h-12 lg:w-auto lg:gap-2 lg:px-6",
              )}
            >
              {isLast ? "Mulai" : (
                <>
                  <span className="sr-only lg:not-sr-only">Lanjut</span>
                  <ArrowRight className="size-5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </section>

      <p className="sr-only" aria-live="polite">
        Slide {index + 1} dari {ONBOARDING_SLIDES.length}: {slide.title}
      </p>
    </div>
  );
}
