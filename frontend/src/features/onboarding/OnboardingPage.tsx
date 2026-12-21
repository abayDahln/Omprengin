import { Fragment, useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { markOnboardingSeen } from "../../lib/onboarding";
import { ONBOARDING_SLIDES } from "./slides";

const SWIPE_THRESHOLD = 48;
const SLIDE_MOTION =
  "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/**
 * First-run intro shown before login. On mobile the photo sits above the copy
 * on the same warm paper surface; from `lg` up it becomes a split layout with
 * the photo on the left and the copy column on the right. Only the photos
 * slide; the copy updates in place. Arrow keys, Escape, swipe and the step
 * rail all navigate.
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
      className="flex h-dvh w-full touch-pan-y flex-col overflow-hidden bg-[#f7f4ee] text-[#1f1b16] lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(30rem,0.85fr)] lg:grid-rows-[minmax(0,1fr)]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <header className="flex shrink-0 items-center px-6 pb-2 pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] lg:hidden">
        <Brand />
      </header>

      <section
        aria-label="Ilustrasi"
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden lg:col-start-1 lg:h-full lg:px-16 xl:px-20"
      >
        <div className="h-full w-full overflow-hidden">
          <div className={cn("flex h-full w-full", SLIDE_MOTION)} style={track}>
            {ONBOARDING_SLIDES.map((item, slideIndex) => (
              <div
                key={item.key}
                aria-hidden={slideIndex !== index}
                inert={slideIndex !== index}
                className="flex h-full w-full shrink-0 items-center justify-center bg-[#f7f4ee] px-4 py-2 lg:px-0 lg:py-10"
              >
                <img
                  src={item.image}
                  alt={item.imageAlt}
                  draggable={false}
                  className="h-full w-full object-contain mix-blend-multiply select-none"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative flex min-h-0 shrink-0 justify-center lg:col-start-2 lg:h-full lg:justify-start">
        <div className="flex w-full max-w-xl flex-col px-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] pt-5 sm:px-8 lg:h-full lg:max-w-none lg:flex-1 lg:justify-between lg:px-16 lg:py-14 xl:px-20">
          <Brand className="hidden lg:flex" />

          <div key={slide.key} className="slide-copy-enter lg:flex lg:flex-1 lg:flex-col lg:justify-center">
            <div role="group" aria-label="Langkah" className="flex items-center">
              {ONBOARDING_SLIDES.map((item, slideIndex) => {
                const active = slideIndex === index;
                return (
                  <Fragment key={item.key}>
                    {slideIndex > 0 ? (
                      <span aria-hidden="true" className="mx-1 h-px w-5 bg-[#1f1b16]/15" />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setIndex(slideIndex)}
                      aria-current={active ? "step" : undefined}
                      aria-label={`Langkah ${slideIndex + 1}: ${item.step}`}
                      className={cn(
                        "group inline-flex h-10 items-center gap-2 rounded-sm px-1 text-sm outline-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0754be]",
                        active ? "font-medium text-[#1f1b16]" : "text-[#5e554a] hover:text-[#1f1b16]",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-2 rounded-full transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
                          active ? "bg-[#0754be]" : "bg-[#1f1b16]/20 group-hover:bg-[#1f1b16]/40",
                        )}
                      />
                      {item.step}
                    </button>
                  </Fragment>
                );
              })}
            </div>

            <h1 className="mt-3 max-w-[30rem] text-balance font-display text-[34px] font-medium leading-[1.12] tracking-[-0.01em] sm:text-[38px] lg:mt-4 lg:min-h-[2.16em] lg:text-[46px] lg:leading-[1.08] lg:tracking-[-0.02em] xl:text-[50px]">
              {slide.title}
            </h1>
            <p className="mt-4 max-w-[30rem] text-[15px] leading-6 text-[#5e554a] lg:mt-5 lg:text-[17px] lg:leading-7">
              {slide.description}
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 pt-7 lg:pt-0">
            <Button
              type="button"
              variant="ghost"
              onClick={finish}
              className="h-12 min-w-12 justify-start px-0 text-sm font-medium text-[#5e554a] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-transparent hover:text-[#1f1b16] active:bg-transparent"
            >
              Lewati
            </Button>
            <Button
              type="button"
              onClick={next}
              className="h-12 gap-2 rounded-[10px] bg-[#0754be] px-5 text-sm font-medium text-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#0443a0] active:scale-[0.98] active:bg-[#03377f] focus-visible:ring-[#0754be]/30 motion-reduce:active:scale-100"
            >
              {isLast ? (
                "Mulai"
              ) : (
                <>
                  Lanjut
                  <ArrowRight className="size-[18px]" strokeWidth={1.5} aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
        </div>
      </section>

      <p className="sr-only" aria-live="polite">
        Langkah {index + 1} dari {ONBOARDING_SLIDES.length}: {slide.title}
      </p>
    </div>
  );
}
