"use client";

import { useRef } from "react";
import { motion, useInView } from "framer-motion";

type Props = {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "span" | "div";
  staggerDelay?: number;
  initialDelay?: number;
  splitBy?: "word" | "line";
};

export default function StaggerText({
  text,
  className = "",
  as: Tag = "div",
  staggerDelay = 0.08,
  initialDelay = 0,
  splitBy = "word",
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-40px 0px" });

  const parts = splitBy === "line" ? text.split("\n") : text.split(" ");

  return (
    <Tag ref={ref as never} className={className}>
      {parts.map((part, i) => (
        <span key={i} className="inline-block overflow-hidden">
          <motion.span
            className="inline-block"
            initial={{ y: "110%", opacity: 0 }}
            animate={
              isInView
                ? { y: "0%", opacity: 1 }
                : { y: "110%", opacity: 0 }
            }
            transition={{
              duration: 0.6,
              delay: initialDelay + i * staggerDelay,
              ease: [0.25, 0.1, 0.25, 1],
            }}
          >
            {part}
          </motion.span>
          {splitBy === "word" && i < parts.length - 1 ? " " : null}
          {splitBy === "line" && i < parts.length - 1 ? <br /> : null}
        </span>
      ))}
    </Tag>
  );
}
