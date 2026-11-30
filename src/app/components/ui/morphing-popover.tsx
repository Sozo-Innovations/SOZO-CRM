import React, {
  createContext,
  useContext,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  motion,
  AnimatePresence,
  type Transition,
  MotionConfig,
} from "motion/react";

// ─── Context ──────────────────────────────────────────────────────────────────

interface MorphingPopoverContextValue {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  uniqueId: string;
  triggerRef: React.RefObject<HTMLDivElement | null>;
}

const MorphingPopoverContext = createContext<MorphingPopoverContextValue | null>(
  null
);

function useMorphingPopover() {
  const ctx = useContext(MorphingPopoverContext);
  if (!ctx)
    throw new Error(
      "MorphingPopover compound components must be used inside <MorphingPopover>"
    );
  return ctx;
}

// ─── Root ─────────────────────────────────────────────────────────────────────

interface MorphingPopoverProps {
  children: ReactNode;
  transition?: Transition;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

let morphingPopoverCounter = 0;

export function MorphingPopover({
  children,
  transition = { type: "spring", bounce: 0.05, duration: 0.3 },
  open,
  onOpenChange,
}: MorphingPopoverProps) {
  const [uniqueId] = React.useState(
    () => `morphing-popover-${++morphingPopoverCounter}`
  );
  const triggerRef = useRef<HTMLDivElement | null>(null);

  const isControlled = open !== undefined;
  const [internalOpen, setInternalOpen] = React.useState(false);
  const isOpen = isControlled ? open : internalOpen;

  const setIsOpen = useCallback(
    (next: boolean) => {
      if (isControlled) {
        onOpenChange?.(next);
      } else {
        setInternalOpen(next);
      }
    },
    [isControlled, onOpenChange]
  );

  return (
    <MotionConfig transition={transition}>
      <MorphingPopoverContext.Provider
        value={{ isOpen, setIsOpen, uniqueId, triggerRef }}
      >
        <div className="relative inline-block">{children}</div>
      </MorphingPopoverContext.Provider>
    </MotionConfig>
  );
}

// ─── Trigger ──────────────────────────────────────────────────────────────────

interface MorphingPopoverTriggerProps {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function MorphingPopoverTrigger({
  children,
  className,
  style,
}: MorphingPopoverTriggerProps) {
  const { isOpen, setIsOpen, uniqueId, triggerRef } = useMorphingPopover();

  return (
    <AnimatePresence>
      {!isOpen && (
        <motion.button
          key="trigger"
          layoutId={`morphing-popover-${uniqueId}`}
          onClick={() => setIsOpen(true)}
          className={className}
          style={{
            borderRadius: 8,
            ...style,
          }}
        >
          <div ref={triggerRef}>{children}</div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

// ─── Content ──────────────────────────────────────────────────────────────────

interface MorphingPopoverContentProps {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function MorphingPopoverContent({
  children,
  className,
  style,
}: MorphingPopoverContentProps) {
  const { isOpen, setIsOpen, uniqueId } = useMorphingPopover();
  const contentRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleClick = (e: MouseEvent) => {
      if (
        contentRef.current &&
        !contentRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, setIsOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={contentRef}
          layoutId={`morphing-popover-${uniqueId}`}
          className={className}
          style={{
            borderRadius: 12,
            position: "absolute",
            bottom: "calc(100% + 8px)",
            left: 0,
            zIndex: 50,
            overflow: "hidden",
            ...style,
          }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
