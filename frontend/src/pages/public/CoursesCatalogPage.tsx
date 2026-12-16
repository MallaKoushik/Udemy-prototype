import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Filter, LayoutGrid, List, RotateCcw, Search, SlidersHorizontal, Star, X } from "lucide-react";
import { api } from "@/lib/api";
import { usePlatform } from "@/context/PlatformContext";
import { Course } from "@/types";
import { Button } from "@/components/ui/Button";
import { CourseCard } from "@/components/marketplace/CourseCard";

export const CoursesCatalogPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories } = usePlatform();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const q = searchParams.get("q") || "";
  const category = searchParams.get("category") || "";
  const minRating = searchParams.get("min_rating") || "";
  const priceType = searchParams.get("price_type") || "";
  const level = searchParams.get("level") || "";
  const language = searchParams.get("language") || "";
  const duration = searchParams.get("duration") || "";
  const skill = searchParams.get("skill") || "";
  const sort = searchParams.get("sort") || "popular";
  const page = Number(searchParams.get("page") || "1");

  const [localSearch, setLocalSearch] = useState(q);

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    if (key !== "page") next.set("page", "1");
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setLocalSearch("");
    setSearchParams(new URLSearchParams());
  };

  const { data, isLoading } = useQuery({
    queryKey: ["courses", "catalog", q, category, minRating, priceType, level, language, duration, skill, sort, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, page_size: 12, sort };
      if (q) params.q = q;
      if (category) params.category = category;
      if (minRating) params.min_rating = minRating;
      if (priceType) params.price_type = priceType;
      if (level) params.level = level;
      if (language) params.language = language;
      if (duration) params.duration = duration;
      if (skill) params.skill = skill;
      return (await api.get("/courses/", { params })).data;
    },
  });

  const courses: Course[] = data?.results || [];
  const totalCount: number = data?.count || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / 12));

  const FilterPanel = () => (
    <div className="space-y-5 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-bold text-[#191631] flex items-center gap-1.5">
          <Filter className="h-4 w-4 text-[#562bd7]" /> Filters
        </span>
        <button onClick={clearAllFilters} className="text-xs font-semibold text-[#562bd7] hover:underline flex items-center gap-1">
          <RotateCcw className="h-3 w-3" /> Clear all
        </button>
      </div>

      <div>
        <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#625e77] mb-2">Category</h4>
        <select
          value={category}
          onChange={(e) => updateParam("category", e.target.value)}
          className="w-full h-9 px-2.5 rounded-[8px] border border-[#e6e2ee] bg-white text-sm text-[#191631]"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>{cat.name}</option>
          ))}
        </select>
      </div>

      <div>
        <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#625e77] mb-2">Minimum Rating</h4>
        <div className="space-y-1.5">
          {["4.5", "4.0", "3.5", ""].map((r) => (
            <label key={r || "any"} className="flex items-center gap-2 cursor-pointer text-xs text-[#191631]">
              <input
                type="radio"
                name="min_rating"
                checked={minRating === r}
                onChange={() => updateParam("min_rating", r)}
                className="accent-[#562bd7]"
              />
              {r ? (
                <span className="flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {r} &amp; up
                </span>
              ) : (
                <span>Any rating</span>
              )}
            </label>
          ))}
        </div>
      </div>

      <div>
        <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#625e77] mb-2">Price</h4>
        <div className="space-y-1.5">
          {[
            { label: "All Prices", val: "" },
            { label: "Paid Courses", val: "paid" },
            { label: "Free Courses", val: "free" },
          ].map((p) => (
            <label key={p.val || "all"} className="flex items-center gap-2 cursor-pointer text-xs text-[#191631]">
              <input
                type="radio"
                name="price_type"
                checked={priceType === p.val}
                onChange={() => updateParam("price_type", p.val)}
                className="accent-[#562bd7]"
              />
              <span>{p.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#625e77] mb-2">Difficulty Level</h4>
        <div className="space-y-1.5">
          {["", "Beginner", "Intermediate", "Advanced", "All Levels"].map((lvl) => (
            <label key={lvl || "any"} className="flex items-center gap-2 cursor-pointer text-xs text-[#191631]">
              <input
                type="radio"
                name="level"
                checked={level === lvl}
                onChange={() => updateParam("level", lvl)}
                className="accent-[#562bd7]"
              />
              <span>{lvl || "All Levels & Tracks"}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#625e77] mb-2">Duration</h4>
        <div className="space-y-1.5">
          {[
            { label: "Any Duration", val: "" },
            { label: "Short (0 – 3 hours)", val: "short" },
            { label: "Medium (3 – 10 hours)", val: "medium" },
            { label: "Comprehensive (10+ hours)", val: "long" },
          ].map((d) => (
            <label key={d.val || "any"} className="flex items-center gap-2 cursor-pointer text-xs text-[#191631]">
              <input
                type="radio"
                name="duration"
                checked={duration === d.val}
                onChange={() => updateParam("duration", d.val)}
                className="accent-[#562bd7]"
              />
              <span>{d.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h4 className="font-bold text-[11px] uppercase tracking-wider text-[#625e77] mb-2">Language</h4>
        <select
          value={language}
          onChange={(e) => updateParam("language", e.target.value)}
          className="w-full h-9 px-2.5 rounded-[8px] border border-[#e6e2ee] bg-white text-sm text-[#191631]"
        >
          <option value="">All Languages</option>
          <option value="English">English</option>
          <option value="Spanish">Spanish</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="bg-[#f9f9fc] min-h-[calc(100vh-160px)]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] pt-[42px] pb-[48px] space-y-[26px]">
        {/* Figma Heading (2:287) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-[8px]">
            <p className="text-[12px] font-bold leading-[16px] uppercase text-[#562bd7]">
              MARKETPLACE / EXPLORE
            </p>
            <h1 className="text-[34px] sm:text-[46px] font-bold leading-[1.08] tracking-[-0.04em] text-[#191631]">
              {q ? `Results for "${q}"` : skill ? `Courses in ${skill}` : "Explore courses"}
            </h1>
            <p className="text-[16px] leading-[21px] text-[#625e77]">
              Build practical skills with hands-on courses made by Folio Studio. ({totalCount} courses)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateParam("q", localSearch);
              }}
              className="relative"
            >
              <Search className="h-4 w-4 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Filter by keyword..."
                className="h-9 pl-9 pr-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm w-48 sm:w-56 focus:outline-none focus:border-[#562bd7]"
              />
            </form>

            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold text-[#625e77]">Sort by:</span>
              <select
                value={sort}
                onChange={(e) => updateParam("sort", e.target.value)}
                className="h-9 px-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm font-semibold text-[#191631]"
                aria-label="Sort courses"
              >
                <option value="popular">Most popular</option>
                <option value="bestseller">Bestsellers</option>
                <option value="rating">Highest rated</option>
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>

            <div className="flex items-center border border-[#e6e2ee] bg-white rounded-[8px] overflow-hidden">
              <button
                onClick={() => setViewMode("grid")}
                className={`p-2 ${viewMode === "grid" ? "bg-[#f1eaff] text-[#562bd7]" : "text-[#625e77]"}`}
                aria-label="Grid view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewMode("list")}
                className={`p-2 ${viewMode === "list" ? "bg-[#f1eaff] text-[#562bd7]" : "text-[#625e77]"}`}
                aria-label="List view"
              >
                <List className="h-4 w-4" />
              </button>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            >
              <SlidersHorizontal className="h-4 w-4" /> Filters
            </Button>
          </div>
        </div>

        {/* Category Pills matching Figma (2:292) */}
        <div className="flex items-center gap-[10px] overflow-x-auto no-scrollbar py-1">
          <button
            onClick={() => updateParam("category", "")}
            className={`px-3 py-1.5 rounded-[6px] text-[12px] font-bold shrink-0 transition-colors ${
              !category ? "bg-[#562bd7] text-white" : "bg-[#f1eaff] text-[#562bd7] hover:bg-[#e5d9ff]"
            }`}
          >
            All courses
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => updateParam("category", cat.slug)}
              className={`px-3 py-1.5 rounded-[6px] text-[12px] font-bold shrink-0 transition-colors ${
                category === cat.slug
                  ? "bg-[#562bd7] text-white"
                  : "bg-[#f1eaff] text-[#562bd7] hover:bg-[#e5d9ff]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Main Grid + Sidebar */}
        <div className="flex gap-8 items-start">
          <aside className="hidden lg:block w-60 shrink-0 rounded-[14px] border border-[#e6e2ee] bg-white p-5">
            <FilterPanel />
          </aside>

          {mobileFiltersOpen && (
            <div className="fixed inset-0 z-50 bg-black/40 lg:hidden flex">
              <div className="w-80 bg-white h-full p-5 overflow-y-auto">
                <div className="flex justify-end mb-2">
                  <button onClick={() => setMobileFiltersOpen(false)} className="p-1">
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <FilterPanel />
              </div>
            </div>
          )}

          <div className="flex-1 min-w-0 space-y-6">
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-[18px]">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-72 rounded-[14px] bg-[#eee7fe]/50 animate-pulse" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-12 text-center">
                <p className="text-lg font-bold text-[#191631]">No courses match your filters</p>
                <p className="text-sm text-[#625e77] mt-1">Try broadening your search or clearing active filters.</p>
                <Button className="mt-4" onClick={clearAllFilters}>Clear all filters</Button>
              </div>
            ) : (
              <>
                <div
                  className={
                    viewMode === "grid"
                      ? "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-[18px]"
                      : "space-y-4"
                  }
                >
                  {courses.map((c) => (
                    <CourseCard key={c.id} course={c} layout={viewMode} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => updateParam("page", String(page - 1))}
                    >
                      Previous
                    </Button>
                    {Array.from({ length: totalPages }).map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => updateParam("page", String(idx + 1))}
                        className={`h-8 w-8 rounded-[8px] text-xs font-bold border ${
                          page === idx + 1
                            ? "bg-[#562bd7] text-white border-[#562bd7]"
                            : "bg-white text-[#191631] border-[#e6e2ee] hover:bg-[#faf9fd]"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => updateParam("page", String(page + 1))}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}

            {/* Figma Bottom Callout Banner (2:373) */}
            <div className="rounded-[12px] bg-[#eee7fe] p-[24px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <p className="text-[18px] font-bold text-[#191631]">
                New to studio learning? Start with our flagship fundamentals.
              </p>
              <Link to="/courses/complete-python-programming-bootcamp">
                <Button>View course →</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
