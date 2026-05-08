import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const statusColors: Record<string, string> = {
  New: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  Contacted: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  "Followed Up": "bg-purple-500/10 text-purple-400 border-purple-500/20",
  Interested: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  "Not Interested": "bg-red-500/10 text-red-400 border-red-500/20",
  Closed: "bg-teal-500/10 text-teal-400 border-teal-500/20",
};

export const priorityColors: Record<string, string> = {
  Low: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  Normal: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  High: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Hot: "bg-red-500/10 text-red-500 border-red-500/20 font-bold",
};

export const qualityColors: Record<string, string> = {
  Weak: "bg-slate-500/10 text-slate-400 border-slate-500/20",
  Cold: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  Warm: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  Hot: "bg-red-500/10 text-red-500 border-red-500/20 font-bold",
  Unrated: "bg-slate-800 text-slate-400 border-slate-700",
};
