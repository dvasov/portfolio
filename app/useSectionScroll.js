import { useLayoutEffect } from "react";
import { gsap } from "gsap";

export function useSectionScroll(root) {
  useLayoutEffect(() => {
    const panels = [...root.current.querySelectorAll(".gallery")].map(section => ({
      section,
      back: section.querySelector(".back-plane"),
      front: section.querySelector(".front-plane"),
    }));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;
    const clamp = gsap.utils.clamp(0, 1);
    const smooth = value => {
      const t = clamp(value);
      return t * t * (3 - 2 * t);
    };
    let scrollTween;
    let destination;
    let departing = null;
    // Start withdrawing the outgoing artwork before moving the page.
    const exit = { panel: null, lead: 0 };
    let frame = 0;

    // Measure the actual document scroll so touch, keys and scrollbar drags
    // produce the same reversible parallax as a mouse wheel gesture.
    function paint() {
      frame = 0;
      // Both cards use the same section boundary and the same exit curve.
      // Only the sign of the vertical motion changes on the return trip.
      const boundary = panels[1].section.getBoundingClientRect().top;
      const fraction = clamp(1 - boundary / window.innerHeight);
      const tolerance = 2 / window.innerHeight;
      if (fraction <= tolerance) departing = 0;
      else if (fraction >= 1 - tolerance) departing = 1;
      else if (departing !== null && Math.abs(fraction - departing) >= 0.8) departing = null;
      panels.forEach((panel, i) => {
        const {section, back, front} = panel;
        const distance = Math.abs(fraction - i);
        const pageTravel = reduced.matches || distance <= tolerance ? 0 : distance;
        const lead = exit.panel === i && !reduced.matches ? exit.lead : 0;
        const progress = pageTravel + lead * (1 - clamp(pageTravel / 0.55));
        const exiting = (exit.panel ?? departing) === i && progress > 0;
        const fade = exiting ? smooth((progress - 0.19) / 0.35) : smooth((progress - 0.12) / 0.65);
        const depth = exiting ? smooth(progress / 0.65) : smooth(progress / 0.82);
        const direction = i ? 1 : -1;
        const offset = direction * pageTravel * window.innerHeight;
        const travelValue = String(exiting ? -progress : progress);
        const signature = [travelValue, pageTravel, window.innerHeight, reduced.matches].join("/");
        if (panel.signature === signature) return;
        panel.signature = signature;
        section.dataset.travel = travelValue;
        section.dispatchEvent(new Event("gallerytravel"));
        back.style.transform = reduced.matches ? "" : "translate3d(0," + (-offset * 0.87) + "px,0)";
        // Counter some of the section travel so the card glides independently
        // of the moving boundary. Leave pointer transforms on the card itself.
        const shrink = exiting ? smooth((progress - 0.06) / 0.49) : 0;
        const scale = 1 - depth * 0.085 - shrink * 0.25;
        // Shift the shrinking frame toward its departure edge without
        // changing the perspective origin used for the mouse interaction.
        const travel = direction * window.innerHeight *
          (exiting ? -0.48 * pageTravel + 0.085 * shrink : -0.34 * pageTravel);
        front.style.transform = progress
          ? `perspective(1800px) translate3d(0,${travel}px,0) rotateX(${direction * depth * 8}deg) scale(${scale})`
          : "";
        front.style.filter = fade > 0.01 ? `blur(${fade * 4}px)` : "";
        front.style.opacity = String(1 - fade);
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function stop() {
      scrollTween?.kill();
      scrollTween = null;
      destination = undefined;
      exit.panel = null;
      exit.lead = 0;
      html.classList.remove("scrolling-gallery");
      schedule();
    }
    function changeSection(event, down) {
      if (document.querySelector("dialog[open]") || !event.cancelable) return;
      const first = panels[0].section.getBoundingClientRect();
      const second = panels[1].section.getBoundingClientRect();
      // Let tall mobile layouts scroll naturally within each section.
      if (down && first.bottom > window.innerHeight + 1) return;
      if (!down && second.top < -1) return;
      event.preventDefault();
      const target = down ? panels[1].section.offsetTop :
        Math.max(0, panels[1].section.offsetTop - window.innerHeight);
      // Once a card has arrived, a new gesture must run its own closing
      // sequence, even during the last few frames of the previous scroll.
      if (scrollTween && destination !== down &&
          Math.abs(second.top - (down ? window.innerHeight : 0)) <= 2 &&
          exit.panel !== (down ? 0 : 1)) stop();
      if (scrollTween) {
        if (destination !== down) {
          destination = down;
          scrollTween.reversed(!scrollTween.reversed());
        }
        return;
      }
      if (Math.abs(window.scrollY - target) < 1) return stop();
      if (reduced.matches) {
        window.scrollTo(0, target);
        return;
      }
      html.classList.add("scrolling-gallery");
      destination = down;
      const position = { fraction: clamp(1 - second.top / window.innerHeight) };
      const distance = Math.abs(Number(down) - position.fraction);
      const fromRest = distance > 0.98;
      exit.panel = fromRest ? (down ? 0 : 1) : null;
      scrollTween = gsap.timeline({
        onUpdate: () => {
          // Apply the scroll and transforms in the same frame, using current
          // dimensions even if the preview is resized during the transition.
          const y = panels[1].section.offsetTop - (1 - position.fraction) * window.innerHeight;
          window.scrollTo(0, y);
          cancelAnimationFrame(frame);
          paint();
        },
        onComplete: stop, onReverseComplete: stop,
      });
      if (fromRest) {
        scrollTween.to(exit, { lead: 0.39, duration: 0.86, ease: "sine.inOut" }, 0);
      }
      scrollTween.to(position, {
        fraction: Number(down), duration: 1.36 * Math.sqrt(distance), ease: "power2.inOut",
      }, fromRest ? 0.46 : 0);
    }

    function wheel(event) {
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX) || Math.abs(event.deltaY)<0.5) return;
      changeSection(event,event.deltaY>0);
    }

    const controller = new AbortController();
    const signal = controller.signal;
    window.addEventListener("wheel", wheel, { passive: false, signal });
    window.addEventListener("scroll", schedule, { passive: true, signal });
    window.addEventListener("resize", schedule, { signal });
    window.addEventListener("touchstart", stop, { passive: true, signal });
    window.addEventListener("keydown", event => {
      if (event.key === "PageDown" || event.key === "PageUp") {
        changeSection(event,event.key === "PageDown");
        return;
      }
      if (["Home", "End", "PageUp", "PageDown", "ArrowUp", "ArrowDown", " "].includes(event.key)) stop();
    }, { signal });
    reduced.addEventListener("change", stop, { signal });
    paint();
    return () => {
      controller.abort();
      stop();
      cancelAnimationFrame(frame);
      panels.forEach(({section, back, front}) => {
        delete section.dataset.travel;
        back.style.removeProperty("transform");
        front.style.removeProperty("transform");
        front.style.removeProperty("opacity");
        front.style.removeProperty("filter");
      });
    };
  }, [root]);
}
