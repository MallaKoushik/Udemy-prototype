import React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9px] text-[14px] font-semibold leading-[18px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#562bd7] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-[var(--brand-primary,#562bd7)] text-white hover:bg-[var(--brand-primary-hover,#4620b8)]",
        outline: "border border-[#e6e2ee] bg-white text-[#191631] hover:bg-[#faf9fd]",
        secondary: "bg-[#f1eaff] text-[#562bd7] hover:bg-[#e5d9ff]",
        ghost: "text-[#191631] hover:bg-[#f1eaff]/60 hover:text-[#562bd7]",
        destructive: "bg-[#DC2626] text-white hover:bg-red-700",
        dark: "bg-[#24134d] text-white hover:bg-[#3d2a61]",
        plum: "bg-[#3d2a61] text-white hover:bg-[#4e367a]",
      },
      size: {
        default: "h-10 px-4 py-2.5",
        sm: "h-9 px-3.5 text-[13px]",
        lg: "h-11 px-5 py-3 text-[14px]",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
  )
);
Button.displayName = "Button";
