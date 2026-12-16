import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Heart, ShoppingCart } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Course } from "@/types";
import { formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { EditorialCourseCover, makeCourseCode, pickCoverTheme } from "@/components/EditorialCourseCover";

interface CourseCardProps {
  course: Course;
  layout?: "grid" | "list";
}

export const CourseCard: React.FC<CourseCardProps> = ({ course, layout = "grid" }) => {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [hovered, setHovered] = useState(false);
  const [busyCart, setBusyCart] = useState(false);

  const handleToggleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    try {
      const res = await api.post("/learner/wishlist/toggle/", { course_id: course.id });
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["course-detail", course.slug] });
      toast({ title: res.data.detail, type: "success" });
    } catch (err) {
      toast({ title: "Wishlist error", description: getErrorMessage(err), type: "error" });
    }
  };

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    setBusyCart(true);
    try {
      await api.post("/cart/add/", { course_id: course.id });
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      toast({ title: "Added to cart", description: course.title, type: "success" });
    } catch (err) {
      toast({ title: "Notice", description: getErrorMessage(err), type: "info" });
    } finally {
      setBusyCart(false);
    }
  };

  const ratingNum = parseFloat(course.rating_avg || "0");
  const coverTheme = pickCoverTheme(course.category_name, course.id);
  const coverCode = makeCourseCode(course.title, course.category_name, course.id);
  const eyebrowLabel = course.is_bestseller
    ? "BESTSELLER"
    : (course.category_name || "STUDIO COURSE").toUpperCase();

  if (layout === "list") {
    return (
      <Link
        to={`/courses/${course.slug}`}
        className="flex flex-col sm:flex-row gap-4 rounded-[14px] border border-[#e6e2ee] bg-white p-4 hover:shadow-md transition-shadow"
      >
        <EditorialCourseCover
          eyebrow={course.category_name || "STUDIO"}
          headline={coverCode}
          theme={coverTheme}
          customImageUrl={course.thumbnail_url}
          size="sm"
          className="w-full sm:w-56 h-36 rounded-[10px] shrink-0"
        />
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase text-[#562bd7] mb-1">{eyebrowLabel}</p>
                <h3 className="text-[17px] font-bold text-[#191631] hover:text-[#562bd7] line-clamp-2">
                  {course.title}
                </h3>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[16px] font-bold text-[#191631]">
                  {course.is_free ? "Free" : `$${course.price}`}
                </p>
                {!course.is_free && parseFloat(course.original_price) > parseFloat(course.price) && (
                  <p className="text-xs text-[#625e77] line-through">${course.original_price}</p>
                )}
              </div>
            </div>
            <p className="text-xs text-[#625e77] mt-1 line-clamp-2">{course.subtitle}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
              <span className="font-semibold text-[#9a530a]">
                {ratingNum.toFixed(1)} ★ ({course.review_count.toLocaleString()})
              </span>
              <span className="text-[#625e77]">· {course.lesson_count} lessons · {formatDuration(course.duration_minutes)}</span>
              <span className="text-[#625e77]">· {course.level}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-3">
            {course.is_enrolled ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/learn/${course.slug}`);
                }}
              >
                Go to course
              </Button>
            ) : (
              <Button size="sm" onClick={handleAddToCart} disabled={busyCart}>
                <ShoppingCart className="h-3.5 w-3.5" /> Add to cart
              </Button>
            )}
            <button
              onClick={handleToggleWishlist}
              className={`p-2 rounded-[9px] border border-[#e6e2ee] hover:bg-[#faf9fd] ${
                course.in_wishlist ? "text-red-500" : "text-[#625e77]"
              }`}
              title="Save course"
            >
              <Heart className={`h-4 w-4 ${course.in_wishlist ? "fill-red-500" : ""}`} />
            </button>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <div
      className="relative group flex flex-col rounded-[14px] border border-[#e6e2ee] bg-white overflow-visible hover:shadow-md transition-all"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link to={`/courses/${course.slug}`} className="flex flex-col flex-1 overflow-hidden rounded-[14px]">
        <div className="relative h-[148px] w-full overflow-hidden">
          <EditorialCourseCover
            eyebrow={course.category_name || "STUDIO"}
            headline={coverCode}
            theme={coverTheme}
            customImageUrl={course.thumbnail_url}
            className="w-full h-full"
          />
          <button
            onClick={handleToggleWishlist}
            className="absolute top-2.5 right-2.5 h-7 w-7 rounded-full bg-white/90 border border-[#e6e2ee] flex items-center justify-center shadow-sm hover:scale-105 transition-transform z-20"
            aria-label="Save course"
          >
            <Heart className={`h-3.5 w-3.5 ${course.in_wishlist ? "fill-red-500 text-red-500" : "text-[#191631]"}`} />
          </button>
        </div>

        <div className="p-[16px] flex-1 flex flex-col justify-between gap-[8px]">
          <div className="space-y-[6px]">
            <p className="text-[10px] font-bold leading-[13px] tracking-wide uppercase text-[#562bd7]">
              {eyebrowLabel}
            </p>
            <h3 className="text-[17px] font-bold leading-[22px] text-[#191631] line-clamp-1 group-hover:text-[#562bd7] transition-colors">
              {course.title}
            </h3>
            <p className="text-[12px] leading-[16px] text-[#625e77]">
              {course.lesson_count} lessons · {formatDuration(course.duration_minutes)}
            </p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[12px] font-semibold leading-[16px] text-[#9a530a]">
              {ratingNum.toFixed(1)} ★ ({course.review_count.toLocaleString()})
            </span>
            <span className="text-[16px] font-bold leading-[21px] text-[#191631]">
              {course.is_free ? "Free" : `$${course.price}`}
            </span>
          </div>
        </div>
      </Link>

      {/* Interactive Preview Popover */}
      {hovered && (
        <div className="hidden lg:block absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-72 rounded-[14px] border border-[#e6e2ee] bg-white p-4 shadow-2xl z-30 pointer-events-auto">
          <p className="text-xs font-bold text-[#191631] mb-1 line-clamp-2">{course.title}</p>
          <p className="text-[11px] text-[#625e77] mb-2">
            {course.section_count} modules · {course.lesson_count} lessons · {course.level}
          </p>
          <p className="text-[10px] font-bold uppercase text-[#562bd7] mb-1.5">What you&apos;ll learn</p>
          <ul className="space-y-1 mb-3">
            {(course.learning_objectives || []).slice(0, 3).map((obj, idx) => (
              <li key={idx} className="flex items-start gap-1.5 text-xs text-[#191631]">
                <Check className="h-3.5 w-3.5 text-[#176348] shrink-0 mt-0.5" />
                <span className="line-clamp-2">{obj}</span>
              </li>
            ))}
          </ul>
          {course.is_enrolled ? (
            <Button
              size="sm"
              className="w-full"
              onClick={(e) => {
                e.preventDefault();
                navigate(`/learn/${course.slug}`);
              }}
            >
              Go to course
            </Button>
          ) : (
            <Button size="sm" className="w-full" onClick={handleAddToCart} disabled={busyCart}>
              <ShoppingCart className="h-3.5 w-3.5" /> Add to cart
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
