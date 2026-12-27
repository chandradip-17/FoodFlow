"use client";
import NextImage, { type ImageProps } from "next/image";
import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/cn";

/** next/image that never shows a broken picture: try the optimiser, then the source itself, then a drawn placeholder. */
export default function Photo({ className, fill, alt, ...p }: ImageProps) {
  const [stage, setStage] = useState<"optimised" | "direct" | "none">("optimised");
  if (stage === "none") return <span role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={!alt || undefined} className={cn("grid place-items-center bg-subtle text-muted", fill && "absolute inset-0 size-full", className)} style={fill ? undefined : { width: p.width, height: p.height }}><UtensilsCrossed className="size-1/3 max-h-10 max-w-10" aria-hidden /></span>;
  return <NextImage key={stage} {...p} alt={alt} fill={fill} className={className} unoptimized={stage === "direct"} onError={() => setStage(stage === "optimised" ? "direct" : "none")} />;
}
