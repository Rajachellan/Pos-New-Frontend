"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";

interface AnimatedStatNumberProps {
  target: number;
  suffix?: string;
  decimals?: number;
  finalText: string;
}

/**
 * Counts up smoothly once when scrolled into view.
 * Always renders the exact finalText on SSR and when prefers-reduced-motion is active,
 * guaranteeing zero layout shift and never getting stuck at 0.
 */
export function AnimatedStatNumber({
  target,
  suffix = "",
  decimals = 0,
  finalText,
}: AnimatedStatNumberProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: "some" });
  const prefersReducedMotion = useReducedMotion();
  const [displayText, setDisplayText] = useState<string>(finalText);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (!inView || prefersReducedMotion || hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    const durationMs = 680;
    const startTime = performance.now();
    const startValue = decimals > 0 ? Math.max(0, target - 12) : 0;

    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Smooth cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (target - startValue) * eased;

      if (progress >= 1) {
        setDisplayText(finalText);
        return;
      }

      if (decimals > 0) {
        setDisplayText(`${current.toFixed(decimals)}${suffix}`);
      } else {
        setDisplayText(`${Math.round(current).toLocaleString("en-US")}${suffix}`);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, prefersReducedMotion, target, suffix, decimals, finalText]);

  return (
    <span ref={ref} className="tabular-nums inline-block">
      {displayText}
    </span>
  );
}

interface ParallaxCtaBannerProps {
  imageUrl: string;
  children: React.ReactNode;
}

/**
 * Full-width CTA section with a slow scroll-linked parallax photo and rich wine overlay.
 * Automatically disables transform movement when prefers-reduced-motion is enabled.
 */
export function ParallaxCtaBanner({ imageUrl, children }: ParallaxCtaBannerProps) {
  const containerRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const y = useTransform(scrollYProgress, [0, 1], ["-8%", "8%"]);

  return (
    <section
      ref={containerRef}
      className="relative py-16 lg:py-32 bg-[#3B0D16] overflow-hidden"
    >
      <motion.div
        style={{
          y: prefersReducedMotion ? "0%" : y,
          backgroundImage: `url('${imageUrl}')`,
        }}
        aria-hidden="true"
        className="absolute -inset-y-12 inset-x-0 bg-cover bg-center scale-105 will-change-transform"
      />
      {/* Rich wine architectural overlay */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-[#3B0D16]/90 via-[#3B0D16]/82 to-[#151B2E]/88"
      />
      {/* Subtle top & bottom brass hairlines */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-[#B98A3E]/35" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-[#B98A3E]/35" />

      <div className="relative z-10">{children}</div>
    </section>
  );
}
