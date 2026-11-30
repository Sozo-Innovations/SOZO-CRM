import { motion } from "motion/react";

interface BorderTrailProps {
  className?: string;
  size?: number;
}

export function BorderTrail({ className = "", size = 120 }: BorderTrailProps) {
  const backgroundSize = `${Math.max(200, (size / 120) * 300)}% 100%`;

  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] border-2 border-transparent ${className}`}
      style={{
        backgroundSize,
        backgroundPosition: "0% 50%",
        mask: "linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)",
        maskComposite: "exclude",
        WebkitMaskComposite: "xor",
      }}
      animate={{ backgroundPosition: ["0% 50%", "100% 50%"] }}
      transition={{ duration: 3, repeat: Infinity, repeatType: "loop", ease: "linear" }}
    />
  );
}
