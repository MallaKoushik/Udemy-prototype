import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Quote,
} from "lucide-react";
import { api, getErrorMessage, resolveMediaUrl } from "@/lib/api";
import { usePlatform } from "@/context/PlatformContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Course } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { CourseCard } from "@/components/marketplace/CourseCard";
import { CourseCarousel } from "@/components/marketplace/CourseCarousel";
import { EditorialCourseCover } from "@/components/EditorialCourseCover";

const TOPIC_SHORTCUTS = [
  { label: "All topics", slug: "" },
  { label: "Design", slug: "ui-ux-design" },
  { label: "Data", slug: "data-science" },
  { label: "Product", slug: "business-management" },
  { label: "Leadership", slug: "personal-development" },
];

const POPULAR_SKILLS = [
  "Python",
  "React",
  "Django",
  "TypeScript",
  "LLMs",
  "AWS",
  "PostgreSQL",
  "Power BI",
  "Excel",
  "Figma",
  "Cybersecurity",
  "Kubernetes",
];

export const HomePage: React.FC = () => {
  const { settings, faqs, categories } = usePlatform();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedTopicSlug, setSelectedTopicSlug] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState("");

  const { data: popularFilteredRes } = useQuery({
    queryKey: ["courses", "home-popular-filter", selectedTopicSlug],
    queryFn: async () =>
      (await api.get("/courses/", { params: { category: selectedTopicSlug || undefined, sort: "popular", page_size: 4 } })).data,
  });

  const { data: featuredRes } = useQuery({
    queryKey: ["courses", "home-featured"],
    queryFn: async () => (await api.get("/courses/", { params: { featured: true, page_size: 10 } })).data,
  });

  const { data: trendingRes } = useQuery({
    queryKey: ["courses", "home-trending"],
    queryFn: async () => (await api.get("/courses/", { params: { trending: true, page_size: 10 } })).data,
  });

  const { data: bestsellerRes } = useQuery({
    queryKey: ["courses", "home-bestseller"],
    queryFn: async () => (await api.get("/courses/", { params: { bestseller: true, page_size: 10 } })).data,
  });

  const { data: topRatedRes } = useQuery({
    queryKey: ["courses", "home-top-rated"],
    queryFn: async () => (await api.get("/courses/", { params: { sort: "rating", page_size: 10 } })).data,
  });

  const { data: newestRes } = useQuery({
    queryKey: ["courses", "home-newest"],
    queryFn: async () => (await api.get("/courses/", { params: { sort: "newest", page_size: 10 } })).data,
  });

  const { data: careerPaths } = useQuery({
    queryKey: ["career-paths"],
    queryFn: async () => (await api.get("/career-paths/")).data,
  });

  const slides = settings?.hero_slides || [];
  const activeSlide = slides[slideIdx % Math.max(1, slides.length)];
  const heroTitle = slideIdx === 0 ? "Learn what’s next." : activeSlide?.title || "Learn what’s next.";
  const heroSubtitle =
    slideIdx === 0
      ? "Practical, studio-built courses for curious people building meaningful careers."
      : activeSlide?.subtitle || "Practical, studio-built courses for curious people building meaningful careers.";

  const popularCourses: Course[] = popularFilteredRes?.results || [];
  const samplePreviewCourse = popularCourses[0] || (featuredRes?.results || [])[0];

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      const res = await api.post("/public/newsletter/", { email: newsletterEmail.trim() });
      toast({ title: "Subscribed", description: res.data.detail, type: "success" });
      setNewsletterEmail("");
    } catch (err) {
      toast({ title: "Error", description: getErrorMessage(err), type: "error" });
    }
  };

  const benefitIcons: Record<string, React.ReactNode> = {
    BookOpen: <BookOpen className="h-5 w-5 text-[#562bd7]" />,
    CheckCircle2: <CheckCircle2 className="h-5 w-5 text-[#562bd7]" />,
    Award: <Award className="h-5 w-5 text-[#562bd7]" />,
    Clock: <Clock className="h-5 w-5 text-[#562bd7]" />,
  };

  return (
    <div className="bg-[#f9f9fc]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[104px] pt-[26px] pb-[48px] space-y-[26px]">
        {/* Editorial Hero Feature (Matches Figma 2:123) */}
        <section className="relative rounded-[18px] bg-[#eee7fe] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <motion.div
            key={slideIdx}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="lg:col-span-6 p-7 sm:p-10 lg:p-[42px] flex flex-col items-start justify-center gap-[18px]"
          >
            <span className="inline-flex items-center rounded-[6px] bg-[#f1eaff] px-[9px] py-[6px] text-[11px] font-bold leading-[14px] tracking-wide uppercase text-[#562bd7]">
              {slideIdx === 0 ? "THE SKILLS STUDIO" : activeSlide?.badge || "THE SKILLS STUDIO"}
            </span>
            <h1 className="text-[42px] sm:text-[56px] lg:text-[66px] font-bold leading-[1.07] tracking-[-0.04em] text-[#191631]">
              {heroTitle}
            </h1>
            <p className="text-[16px] sm:text-[18px] leading-[23px] text-[#625e77] max-w-[410px]">
              {heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-[12px] pt-1">
              <Link to={activeSlide?.cta_link || "/courses"}>
                <Button size="lg" className="h-[44px]">
                  Explore courses &nbsp;↗
                </Button>
              </Link>
              <Button
                variant="secondary"
                size="lg"
                className="h-[44px]"
                onClick={() => setPreviewModalOpen(true)}
              >
                See a free lesson
              </Button>
            </div>
          </motion.div>

          <div className="lg:col-span-6 min-h-[260px] lg:h-[398px] relative">
            <EditorialCourseCover
              eyebrow={slideIdx === 0 ? "FIELDNOTES / 001" : `FIELDNOTES / 00${slideIdx + 1}`}
              headline={slideIdx === 0 ? "Design systems" : activeSlide?.badge || "Studio craft"}
              theme="purple"
              size="lg"
              className="w-full h-full"
            />
            {slides.length > 1 && (
              <div className="absolute bottom-4 right-4 flex items-center gap-1.5 z-20">
                <button
                  onClick={() => setSlideIdx((p) => (p - 1 + slides.length) % slides.length)}
                  className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-sm"
                  aria-label="Previous hero slide"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setSlideIdx((p) => (p + 1) % slides.length)}
                  className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-sm"
                  aria-label="Next hero slide"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Marketplace Proof Points (Matches Figma 2:157) */}
        <section className="flex flex-wrap items-center justify-between gap-4 py-1 text-[13px] font-semibold leading-[17px] text-[#625e77]">
          <span>40+ studio-built courses</span>
          <span>★ &nbsp;4.8 average course rating</span>
          <span>↺ &nbsp;Lifetime access</span>
          <span>✓ &nbsp;Completion certificates</span>
        </section>

        {/* 01 / THE COURSE CATALOG — Popular right now (Matches Figma 2:162–2:267) */}
        <section className="space-y-[26px]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-[3px]">
              <p className="text-[11px] font-bold leading-[14px] uppercase text-[#562bd7]">
                01 / THE COURSE CATALOG
              </p>
              <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.25] tracking-[-0.04em] text-[#191631]">
                Popular right now
              </h2>
            </div>
            <Link to="/courses">
              <Button variant="secondary" size="lg" className="h-[44px]">
                View all courses &nbsp;→
              </Button>
            </Link>
          </div>

          {/* Topic Shortcut Pills */}
          <div className="flex flex-wrap items-center gap-[10px]">
            {TOPIC_SHORTCUTS.map((t) => {
              const active = selectedTopicSlug === t.slug;
              return (
                <button
                  key={t.label}
                  onClick={() => setSelectedTopicSlug(t.slug)}
                  className={`h-[44px] px-[14px] rounded-[9px] text-[14px] font-semibold transition-colors ${
                    active
                      ? "bg-[#562bd7] text-white"
                      : "bg-[#f1eaff] text-[#562bd7] hover:bg-[#e5d9ff]"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* 4-column Course Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[18px]">
            {popularCourses.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>

          {/* Studio Approach CTA Banner (Matches Figma 2:264) */}
          <div className="rounded-[12px] bg-[#eee7fe] p-[24px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <p className="text-[19px] sm:text-[21px] font-bold leading-[27px] text-[#191631]">
              Real projects. Skills you can use on Monday.
            </p>
            <Link to="/courses" className="shrink-0">
              <Button size="lg" className="h-[44px]">Find your next course</Button>
            </Link>
          </div>
        </section>

        {/* All Marketplace Carousels & Categories styled with Folio Tokens */}
        <div className="pt-4 space-y-6 divide-y divide-[#e6e2ee]">
          <CourseCarousel
            title="Featured Courses"
            subtitle="Flagship studio programs curated for immediate workplace impact"
            courses={(featuredRes?.results || []) as Course[]}
          />

          <CourseCarousel
            title="Trending Now"
            subtitle="Fastest-growing skills across technology, AI, and cloud teams"
            courses={(trendingRes?.results || []) as Course[]}
          />

          <CourseCarousel
            title="Bestselling Courses"
            subtitle="Most enrolled programs across the enterprise marketplace"
            courses={(bestsellerRes?.results || []) as Course[]}
          />

          <CourseCarousel
            title="Top-Rated Courses"
            subtitle="Highest learner satisfaction scores across quizzes and labs"
            courses={(topRatedRes?.results || []) as Course[]}
          />

          <CourseCarousel
            title="Recently Added Courses"
            subtitle="Latest curriculum releases published by our studio"
            courses={(newestRes?.results || []) as Course[]}
          />

          {/* 15 Categories */}
          <section className="py-8">
            <div className="flex items-end justify-between mb-4">
              <div>
                <p className="text-[11px] font-bold uppercase text-[#562bd7]">02 / DISCIPLINES</p>
                <h2 className="text-[26px] font-bold tracking-[-0.03em] text-[#191631]">Top Learning Categories</h2>
              </div>
              <Link to="/courses" className="text-sm font-semibold text-[#562bd7] hover:underline">
                Explore catalog →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {categories.slice(0, 15).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/courses?category=${cat.slug}`}
                  className="group rounded-[12px] border border-[#e6e2ee] bg-white hover:border-[#562bd7] p-4 transition-all"
                >
                  <p className="text-sm font-bold text-[#191631] group-hover:text-[#562bd7] truncate">{cat.name}</p>
                  <p className="text-xs text-[#625e77] mt-1">{cat.course_count ?? 0} courses</p>
                </Link>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {POPULAR_SKILLS.map((skill) => (
                <button
                  key={skill}
                  onClick={() => navigate(`/courses?skill=${encodeURIComponent(skill)}`)}
                  className="px-3.5 py-1.5 rounded-[8px] bg-[#f1eaff] text-[#562bd7] text-xs font-semibold hover:bg-[#562bd7] hover:text-white transition-colors"
                >
                  {skill}
                </button>
              ))}
            </div>
          </section>

          {/* Career Learning Paths */}
          <section className="py-8">
            <div className="mb-5">
              <p className="text-[11px] font-bold uppercase text-[#562bd7]">03 / LEARNING TRACKS</p>
              <h2 className="text-[26px] font-bold tracking-[-0.03em] text-[#191631]">Career Development Paths</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {(careerPaths || []).map((path: { id: number; title: string; subtitle: string; target_role: string; estimated_hours: number; courses: Course[] }) => (
                <div key={path.id} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <Badge variant="default">{path.target_role}</Badge>
                      <span className="text-xs font-semibold text-[#625e77]">{path.estimated_hours} hrs</span>
                    </div>
                    <h3 className="text-base font-bold text-[#191631]">{path.title}</h3>
                    <p className="text-xs text-[#625e77] mt-1 leading-relaxed">{path.subtitle}</p>
                    <div className="mt-4 space-y-1.5">
                      {path.courses.slice(0, 4).map((c) => (
                        <Link
                          key={c.id}
                          to={`/courses/${c.slug}`}
                          className="flex items-center gap-2 text-xs font-medium text-[#191631] hover:text-[#562bd7] py-1"
                        >
                          <Layers className="h-3.5 w-3.5 text-[#562bd7] shrink-0" />
                          <span className="truncate">{c.title}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                  <Link to="/courses" className="mt-5">
                    <Button variant="secondary" size="sm" className="w-full">Explore track courses</Button>
                  </Link>
                </div>
              ))}
            </div>
          </section>

          {/* Learning Benefits & Demo Testimonials */}
          <section className="py-8 space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(settings?.learning_benefits || []).map((b, idx) => (
                <div key={idx} className="rounded-[12px] border border-[#e6e2ee] bg-white p-5">
                  <div className="h-10 w-10 rounded-[8px] bg-[#f1eaff] flex items-center justify-center mb-3">
                    {benefitIcons[b.icon] || <Award className="h-5 w-5 text-[#562bd7]" />}
                  </div>
                  <h3 className="text-sm font-bold text-[#191631]">{b.title}</h3>
                  <p className="text-xs text-[#625e77] mt-1.5 leading-relaxed">{b.description}</p>
                </div>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[22px] font-bold text-[#191631]">Learner Stories</h2>
                <Badge variant="neutral">Demo Content</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(settings?.testimonials || []).map((t) => (
                  <div key={t.id} className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 flex flex-col justify-between">
                    <div>
                      <Quote className="h-5 w-5 text-[#562bd7] mb-2" />
                      <p className="text-sm text-[#191631] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#e6e2ee]">
                      <p className="text-xs font-bold text-[#191631]">{t.name}</p>
                      <p className="text-[11px] text-[#625e77]">{t.role} · {t.course}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* FAQs + Newsletter */}
          <section id="faq" className="py-8 space-y-6">
            <h2 className="text-[24px] font-bold text-[#191631]">Frequently Asked Questions</h2>
            <div className="max-w-3xl space-y-2.5">
              {faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={faq.id} className="rounded-[12px] border border-[#e6e2ee] bg-white overflow-hidden">
                    <button
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#191631] hover:bg-[#faf9fd]"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown className={`h-4 w-4 text-[#625e77] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-sm text-[#625e77] leading-relaxed border-t border-[#e6e2ee] pt-3">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-[14px] bg-[#eee7fe] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <h3 className="text-xl font-bold text-[#191631]">Stay ahead with weekly studio briefings</h3>
                <p className="text-sm text-[#625e77] mt-1">New course launches, study guides, and career learning tracks.</p>
              </div>
              <form onSubmit={handleNewsletter} className="flex w-full md:w-auto gap-2">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your work email"
                  className="flex-1 md:w-64 h-10 px-3.5 rounded-[9px] border border-[#e6e2ee] bg-white text-sm"
                />
                <Button type="submit">Subscribe</Button>
              </form>
            </div>
          </section>
        </div>
      </div>

      {/* Free Preview Lesson Modal (Hero "See a free lesson") */}
      <Modal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title={samplePreviewCourse?.title ? `${samplePreviewCourse.title} — Free Lesson Preview` : "Free Lesson Preview"}
        subtitle="Studio Lesson Demonstration"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <video
            src={resolveMediaUrl(samplePreviewCourse?.preview_video_url || "/media/videos/intro-engineering.webm")}
            controls
            autoPlay
            className="w-full rounded-[10px] bg-[#24134d] aspect-video"
          />
          {samplePreviewCourse && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-[#625e77]">Want full access to all modules, assessments, and certificate?</p>
              <Link to={`/courses/${samplePreviewCourse.slug}`} onClick={() => setPreviewModalOpen(false)}>
                <Button size="sm">View full course →</Button>
              </Link>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
