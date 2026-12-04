"use client";

import { motion, useReducedMotion } from "framer-motion";

export function SanctuaryBackdrop() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080A11]"
    >
      {/* Single ultra-soft warm amber & twilight dusk radial wash */}
      <motion.div
        initial={false}
        animate={
          prefersReducedMotion
            ? undefined
            : { opacity: [0.65, 0.9, 0.65], scale: [1, 1.03, 1] }
        }
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        className="absolute left-1/2 top-[18%] h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(224,164,88,0.11)_0%,rgba(146,152,190,0.055)_44%,transparent_72%)] blur-3xl"
      />
    </div>
  );
}
