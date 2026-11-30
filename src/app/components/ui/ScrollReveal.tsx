import { motion, HTMLMotionProps } from "motion/react";
import React from "react";

interface ScrollRevealProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  delay?: number;
  staggerChildren?: number;
  className?: string;
  once?: boolean;
}

export function ScrollReveal({
  children,
  delay = 0,
  staggerChildren = 0.09,
  className = "",
  once = false,
  ...props
}: ScrollRevealProps) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once, margin: '0px 0px -50px 0px' }}
      variants={{
        hidden: {
          opacity: 0,
          y: 20,
          filter: 'blur(4px)',
        },
        visible: {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          transition: {
            duration: 0.6,
            delay,
            staggerChildren,
            ease: "easeOut",
          },
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function ScrollRevealItem({ children, className = "", ...props }: HTMLMotionProps<"div">) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 20, filter: 'blur(4px)' },
        visible: {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          transition: { duration: 0.5, ease: "easeOut" }
        },
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}
