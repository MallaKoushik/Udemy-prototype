import React from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "bestseller" | "featured" | "success" | "warning" | "danger" | "neutral";
}

export const Badge: React.FC<BadgeProps> = ({ className, variant = "default", ...props }) => {
  const styles: Record<string, string> = {
    default: "bg-[#f1eaff] text-[#562bd7] border-transparent",
    bestseller: "bg-[#f1eaff] text-[#562bd7] border-transparent",
    featured: "bg-[#eee7fe] text-[#562bd7] border-transparent",
    success: "bg-[#ddf5e8] text-[#176348] border-transparent",
    warning: "bg-amber-50 text-[#9a530a] border-amber-200",
    danger: "bg-red-50 text-[#DC2626] border-red-200",
    neutral: "bg-[#f1eff7] text-[#625e77] border-transparent",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[5px] border px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase",
        styles[variant],
        className
      )}
      {...props}
    />
  );
};
