"use client";
import { Chip } from "../ui/form";
import { useQuery } from "./filters";
export function SearchDiet() {
  const { params, set } = useQuery();
  const diet = params.get("diet") ?? "";
  return <div className="flex gap-2" role="group" aria-label="Diet">{([["", "All dishes"], ["veg", "Vegetarian"], ["vegan", "Vegan"]] as const).map(([v, label]) => <Chip key={v} active={diet === v} onClick={() => set({ diet: v })}>{label}</Chip>)}</div>;
}
