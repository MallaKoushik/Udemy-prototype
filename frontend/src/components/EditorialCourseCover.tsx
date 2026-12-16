import React from "react";
import { resolveMediaUrl } from "@/lib/api";

export type CoverTheme = "purple" | "blue" | "mint" | "peach";

const THEME_CONFIG: Record<
  CoverTheme,
  { bg: string; eyebrow: string; title: string; stroke: string }
> = {
  purple: {
    bg: "#5127bd",
    eyebrow: "#efe6ff",
    title: "#ffffff",
    stroke: "#bea0ff",
  },
  blue: {
    bg: "#bddaff",
    eyebrow: "#203877",
    title: "#203877",
    stroke: "#5c88d6",
  },
  mint: {
    bg: "#ccefda",
    eyebrow: "#1b5342",
    title: "#1b5342",
    stroke: "#4aa37e",
  },
  peach: {
    bg: "#f7cfb2",
    eyebrow: "#78291f",
    title: "#78291f",
    stroke: "#c86e4b",
  },
};

export function pickCoverTheme(categoryName = "", id = 0): CoverTheme {
  const lower = categoryName.toLowerCase();
  if (lower.includes("data") || lower.includes("sql") || lower.includes("python") || lower.includes("cloud")) {
    return "blue";
  }
  if (lower.includes("product") || lower.includes("ai") || lower.includes("machine") || lower.includes("finance") || lower.includes("excel")) {
    return "mint";
  }
  if (lower.includes("business") || lower.includes("lead") || lower.includes("human") || lower.includes("market") || lower.includes("personal")) {
    return "peach";
  }
  const themes: CoverTheme[] = ["purple", "blue", "mint", "peach"];
  return themes[id % themes.length];
}

export function makeCourseCode(title: string, categoryName: string, id: number): string {
  const num = String((id % 99) + 1).padStart(2, "0");
  const initials = (categoryName || title || "CS")
    .split(/[\s/&]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
  return `${num} / ${initials || "CR"}`;
}

interface EditorialCourseCoverProps {
  eyebrow: string;
  headline: string;
  theme?: CoverTheme;
  customImageUrl?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

export const EditorialCourseCover: React.FC<EditorialCourseCoverProps> = ({
  eyebrow,
  headline,
  theme = "purple",
  customImageUrl,
  size = "md",
  className = "",
}) => {
  // If user uploaded a non-default photo/thumbnail in Media Library (not the auto-generated .svg), show it cleanly
  const isUploadedPhoto =
    customImageUrl &&
    (customImageUrl.includes("/media/thumbnails/") || /^https?:\/\//i.test(customImageUrl)) &&
    !customImageUrl.endsWith(".svg");

  const palette = THEME_CONFIG[theme];

  if (isUploadedPhoto) {
    return (
      <div className={`relative overflow-hidden bg-[#5127bd] ${className}`}>
        <img src={resolveMediaUrl(customImageUrl)} alt={headline} className="w-full h-full object-cover" />
      </div>
    );
  }

  const rings = size === "lg" ? 16 : size === "xs" ? 5 : 9;
  const ringStep = size === "lg" ? 26 : size === "xs" ? 10 : 17;
  const baseR = size === "lg" ? 30 : size === "xs" ? 8 : 13;
  const cx = size === "lg" ? "72%" : "74%";
  const cy = size === "lg" ? "42%" : "44%";

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ backgroundColor: palette.bg }}
    >
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {Array.from({ length: rings }).map((_, idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={baseR + idx * ringStep}
            fill="none"
            stroke={palette.stroke}
            strokeWidth={size === "lg" ? 1.5 : 1.3}
            strokeOpacity={0.55 - idx * 0.02}
          />
        ))}
      </svg>

      <div
        className={`relative z-10 h-full flex flex-col justify-end ${
          size === "lg" ? "p-7" : size === "xs" ? "p-1.5 justify-center items-center" : size === "sm" ? "p-3" : "p-3.5"
        }`}
      >
        <p
          className={`font-bold uppercase tracking-wider truncate ${
            size === "lg" ? "text-[12px] leading-[16px]" : size === "xs" ? "text-[10px] leading-[12px]" : "text-[9px] leading-[12px]"
          }`}
          style={{ color: palette.eyebrow }}
        >
          {eyebrow}
        </p>
        {size !== "xs" && (
          <p
            className={`font-bold tracking-tight truncate ${
              size === "lg"
                ? "text-[34px] sm:text-[40px] leading-[1.15] mt-1"
                : size === "sm"
                ? "text-[16px] leading-[22px] mt-0.5"
                : "text-[20px] leading-[26px] mt-0.5"
            }`}
            style={{ color: palette.title }}
          >
            {headline}
          </p>
        )}
      </div>
    </div>
  );
};
