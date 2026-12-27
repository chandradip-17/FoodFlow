"use client";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

/** A small bowl with a face. Blinks when idle, steams and looks up while it is working. */
export function MealMateAvatar({ thinking = false, className }: { thinking?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("size-10 shrink-0", className)}>
      <circle cx="24" cy="24" r="24" className="fill-brand" />
      {[17, 24, 31].map((x, i) => (
        <motion.path key={x} d={`M${x} 17c0-2.6 2.6-2.6 2.6-5.2`} fill="none" className="stroke-on-brand" strokeWidth="2.2" strokeLinecap="round"
          animate={thinking ? { y: [2, -3], opacity: [0, 1, 0] } : { y: 0, opacity: 0.85 }} transition={thinking ? { duration: 1.1, repeat: Infinity, delay: i * 0.22 } : { duration: 0.2 }} />
      ))}
      <path d="M9 21.5h30a15 15 0 0 1-30 0Z" className="fill-on-brand" />
      <motion.g className="fill-brand" style={{ transformBox: "fill-box", transformOrigin: "center" }} animate={thinking ? { y: -1.5, scaleY: 1 } : { y: 0, scaleY: [1, 1, 0.1, 1, 1] }} transition={thinking ? { duration: 0.2 } : { duration: 4.2, times: [0, 0.46, 0.5, 0.54, 1], repeat: Infinity }}>
        <circle cx="19" cy="27" r="1.9" /><circle cx="29" cy="27" r="1.9" />
      </motion.g>
      <path d="M21 31c1.8 1.6 4.2 1.6 6 0" fill="none" className="stroke-brand" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
