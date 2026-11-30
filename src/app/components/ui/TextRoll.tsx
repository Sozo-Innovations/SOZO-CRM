import { motion, useReducedMotion } from "motion/react";

interface TextRollProps {
  children: string;
  className?: string;
}

export function TextRoll({ children, className = "" }: TextRollProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <span className="inline-block overflow-hidden align-bottom" style={{ perspective: "800px" }}>
      <motion.span
        className={`inline-block ${className}`}
        initial={shouldReduceMotion ? false : { y: "105%", rotateX: -65, opacity: 0 }}
        animate={{ y: 0, rotateX: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "center bottom", backfaceVisibility: "hidden" }}
      >
        {children}
      </motion.span>
    </span>
  );
}
