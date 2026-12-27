"use client";
import { TriangleAlert } from "lucide-react";
import { Button } from "./ui/button";
export default function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="mx-auto grid max-w-md justify-items-center gap-3 px-4 py-20 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-red-soft text-red"><TriangleAlert className="size-7" aria-hidden /></span>
      <h1 className="display mt-2 text-2xl">That did not load</h1>
      <p className="text-muted">Something went wrong on our side. Nothing was ordered or charged.{error.digest && ` Reference ${error.digest}.`}</p>
      <Button className="mt-2" onClick={reset}>Try again</Button>
    </div>
  );
}
