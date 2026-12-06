import { useLayoutEffect } from "react";
import { gsap } from "gsap";

const motion = "(prefers-reduced-motion: no-preference)";

function revealContent(card) {
  const find = gsap.utils.selector(card);
  const enter = gsap.timeline({ defaults: { duration: 0.85, ease: "power3.out" } });
  enter
    .from(find(".logo, nav button"), { y: 10, opacity: 0, stagger: 0.045 }, 0.08)
    .fromTo(find("h1 span"),
      { "--reveal": 0 },
      { "--reveal": 1, duration: 1.08, stagger: 0.12 }, 0.16)
    .from(find(".upper"), { scaleX: 0, transformOrigin: "left center" }, 0.49)
    // Keep the lower line anchored at the arch while drawing outwards.
    .fromTo(find(".lower"), { clipPath: "inset(0 0 0 100%)" },
      { clipPath: "inset(0 0 0 0%)" }, 0.49)
    .from(find(".copy"), { y: 16, opacity: 0, clipPath: "inset(0 0 100% 0)",
      clearProps: "clipPath,transform" }, 0.59)
    .from(find(".label"), { opacity: 0, y: 14 }, 0.61)
    .from(find(".next"), { opacity: 0, scale: 0.9, rotation: -5, duration: 1 }, 0.55);
  return enter;
}

function playOnArrival(card, timeline, image = false) {
  const section = card.closest(".gallery");
  timeline.pause(0);
  let state = "waiting";
  let start = 1;
  function sync() {
    // Let the visible card start on mount, even before the scroll controller
    // publishes its first position or after a development hot reload.
    const travel = section.dataset.travel === undefined
      ? (section.getBoundingClientRect().top <= 0 && section.getBoundingClientRect().bottom > 0 ? 0 : 1)
      : Number(section.dataset.travel);
    if (travel < 0) {
      // Scrub the original reveal backwards, starting wherever it actually
      // reached. The small details withdraw first, then the image closes.
      if (state !== "leaving") start = timeline.progress();
      state = "leaving";
      const t = gsap.utils.clamp(0, 1, image ? (-travel - 0.09) / 0.39 : -travel / 0.48);
      const eased = t * t * (3 - 2 * t);
      // Undo the image's power2.out easing so its closing motion slows
      // smoothly at both ends instead of snapping shut at the last frame.
      const remaining = image ? 1 - Math.cbrt(eased) : (1 - t) ** 1.45;
      timeline.pause().progress(start * remaining, true);
    } else if (travel >= 0.8) {
      if (state !== "waiting") timeline.pause(0);
      state = "waiting";
    } else if (travel <= 0.74 && state !== "playing") {
      state = "playing";
      timeline.play();
    }
  }
  section.addEventListener("gallerytravel", sync);
  sync();
  return () => section.removeEventListener("gallerytravel", sync);
}

function trackPointer(card, background, dialog) {
  const stage = card.closest(".stage");
  const section = card.closest(".gallery");
  let pointer = null, held = false, dirty = true;
  let cx, cy, radius, targetX = 0, targetY = 0;
  let x = 0, y = 0, bx = 0, by = 0, frame = 0, last = 0;

  // Measure the stationary layout only when its position or size changes.
  function measure() {
    const rect = stage.getBoundingClientRect();
    cx = rect.left + rect.width / 2;
    cy = rect.top + rect.height / 2;
    radius = Math.max(1, Math.min(card.offsetWidth, card.offsetHeight) * 0.65);
    dirty = false;
  }

  // One damped pose drives tilt, depth and shadows. The slower background
  // follows the same target. Stop ticking once everything has settled.
  function tick(now) {
    frame = 0;
    const elapsed = last ? now - last : 16;
    last = now;
    if (dirty) measure();
    const travel = Math.abs(Number(section.dataset.travel || 0));
    if (!pointer || dialog.open || travel >= 0.45 || cy < 0 || cy > innerHeight) {
      targetX = targetY = 0;
      held = false;
    } else if (held) {
      targetX = x;
      targetY = y;
    } else {
      const dx = pointer.x - cx, dy = pointer.y - cy;
      const divisor = Math.max(radius, Math.hypot(dx, dy));
      const weight = 1 - Math.min(1, travel / 0.45);
      targetX = weight * dx / divisor;
      targetY = weight * dy / divisor;
    }
    const dt = Math.min(elapsed, 48) / 1000;
    const approach = (a, b, rate) => Math.abs(b - a) < 0.0004 ? b : b + (a - b) * Math.exp(-rate * dt);
    x = approach(x, targetX, 10);
    y = approach(y, targetY, 10);
    bx = approach(bx, targetX, 7);
    by = approach(by, targetY, 7);
    const distance = Math.hypot(x, y);
    const lift = Math.max(0, (distance - 0.06) / 0.94);
    const factor = distance ? lift / distance : 0;
    card.style.transform = x || y
      ? `translate3d(${13*x}px,${13*y}px,0) rotateZ(${0.65*x}deg) rotateY(${5*x}deg) rotateX(${-5*y}deg)`
      : "";
    background.style.translate = bx || by ? `${-9*bx}px ${-9*by}px` : "";
    card.style.setProperty("--lift", lift.toFixed(4));
    card.style.setProperty("--drift", (x * factor).toFixed(4));
    card.style.setProperty("--rise", (y * factor).toFixed(4));
    if (x === targetX && y === targetY && bx === targetX && by === targetY) {
      last = 0;
    } else wake();
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function invalidate() { dirty = true; wake(); }
  function reset() { pointer = null; held = false; wake(); }
  function move(event) {
    if (event.pointerType !== "mouse" || dialog.open) return;
    pointer = { x: event.clientX, y: event.clientY };
    held = card.contains(event.target) && Boolean(event.target.closest("nav button"));
    if (Math.abs(Number(section.dataset.travel || 0)) < 0.45) wake();
  }
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  window.addEventListener("pointermove", move, options);
  window.addEventListener("resize", invalidate, options);
  window.addEventListener("scroll", invalidate, options);
  section.addEventListener("gallerytravel", invalidate, options);
  document.documentElement.addEventListener("pointerleave", reset, options);
  window.addEventListener("blur", reset, options);
  dialog.addEventListener("beforetoggle", reset, options);
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    card.style.removeProperty("transform");
    background.style.removeProperty("translate");
    for (const key of ["--lift", "--drift", "--rise"]) card.style.removeProperty(key);
  };
}

export function useGalleryMotion(stage, dialog) {
  useLayoutEffect(() => {
    const root = stage.current;
    const card = root.querySelector(".foreground");
    const background = root.querySelector(".ghost");
    const mm = gsap.matchMedia();
    let disposed = false, started = false, disposeScene;
    const sceneModule = import("./galleryScene").catch(() => null);
    let scene = null;
    function start() {
      if (disposed || started) return;
      started = true;
      mm.add(motion, () => {
        const content = revealContent(card);
        const image = gsap.timeline({ defaults: { duration: 1.35, ease: "power2.out" } })
          .fromTo(card.querySelector(".arch"), { scale: 0 }, { scale: 1 }, 0)
          .fromTo(card.querySelector(".zoom"), { scale: 1.5 }, { scale: 1 }, 0);
        const stopContent = playOnArrival(card, content);
        const stopImage = playOnArrival(card, image, true);
        return () => { stopContent(); stopImage(); };
      });
      mm.add(motion,
        () => trackPointer(card, background, dialog.current));
      // Commit one renderer before showing any lettering. Never swap glyphs
      // halfway through the reveal on a slow connection.
      try {
        if (scene) disposeScene = scene.createGalleryScene(card);
      } catch (error) {
        console.warn("Using the CSS gallery fallback", error);
      }
      root.dataset.ready = "true";
    }

    // Start with the actual glyph metrics and decoded artwork. Bound the wait
    // so a failed asset cannot leave a section hidden.
    const fonts = [".logo", ".we", ".copy"].map(selector => {
      const style = getComputedStyle(card.querySelector(selector));
      return document.fonts.load(`${style.fontWeight} 16px ${style.fontFamily}`);
    });
    const timer = setTimeout(start, 4000);
    Promise.allSettled([...fonts, card.querySelector(".art").decode(), sceneModule]).then(results => {
      scene = results.at(-1).value;
      start();
    });
    return () => {
      disposed = true;
      clearTimeout(timer);
      disposeScene?.();
      mm.revert();
    };
  }, [stage, dialog]);
}
