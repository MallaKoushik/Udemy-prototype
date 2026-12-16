import React, { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Course } from "@/types";
import { CourseCard } from "./CourseCard";

interface CourseCarouselProps {
  title: string;
  subtitle?: string;
  courses: Course[];
}

export const CourseCarousel: React.FC<CourseCarouselProps> = ({ title, subtitle, courses }) => {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: number) => {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({ left: dir * 640, behavior: "smooth" });
  };

  if (!courses || courses.length === 0) return null;

  return (
    <section className="py-8">
      <div className="flex items-end justify-between mb-5 gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#191631] tracking-[-0.02em]">{title}</h2>
          {subtitle && <p className="text-sm text-[#625e77] mt-1">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => scrollBy(-1)}
            className="h-9 w-9 rounded-full border border-[#e6e2ee] bg-white flex items-center justify-center text-[#191631] hover:bg-[#f1eaff] hover:border-[#562bd7]/30 hover:text-[#562bd7] transition-colors"
            aria-label="Previous courses"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => scrollBy(1)}
            className="h-9 w-9 rounded-full border border-[#e6e2ee] bg-white flex items-center justify-center text-[#191631] hover:bg-[#f1eaff] hover:border-[#562bd7]/30 hover:text-[#562bd7] transition-colors"
            aria-label="Next courses"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pt-1 snap-x"
      >
        {courses.map((course) => (
          <div key={course.id} className="w-[260px] sm:w-[275px] shrink-0 snap-start">
            <CourseCard course={course} />
          </div>
        ))}
      </div>
    </section>
  );
};
