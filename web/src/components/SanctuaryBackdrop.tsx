"use client";

import { motion } from "framer-motion";
import { useSafeReducedMotion } from "./useSafeReducedMotion";

export function SanctuaryBackdrop() {
  const prefersReducedMotion = useSafeReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--bg-canvas)] transition-colors duration-200"
    >
      <motion.div
        initial={false}
        animate={
          prefersReducedMotion
            ? undefined
            : { opacity: [0.65, 0.9, 0.65], scale: [1, 1.03, 1] }
        }
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        style={{ backgroundImage: "var(--backdrop-glow)" }}
        className="absolute left-1/2 top-[18%] h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
      />
    </div>
  );
}
