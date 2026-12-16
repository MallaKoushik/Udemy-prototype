import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, Search } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Course } from "@/types";
import { Button } from "@/components/ui/Button";
import { EditorialCourseCover, makeCourseCode, pickCoverTheme } from "@/components/EditorialCourseCover";

export const MyLearningPage: React.FC = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<"all" | "in_progress" | "completed" | "archived">("all");
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: enrollments, isLoading } = useQuery({
    queryKey: ["learner-enrollments", tab, q],
    queryFn: async () => (await api.get("/learner/enrollments/", { params: { status: tab, q } })).data,
  });

  const handleToggleArchive = async (id: number) => {
    await api.post(`/learner/enrollments/${id}/archive/`);
    queryClient.invalidateQueries({ queryKey: ["learner-enrollments"] });
    toast({ title: "Course status updated", type: "info" });
  };

  const list = enrollments || [];
  const featuredEnr = list[0];

  return (
    <div className="space-y-[24px]">
      {/* Page Heading (Matches Figma 3:26) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-[7px]">
          <p className="text-[12px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / HOME</p>
          <h1 className="text-[34px] sm:text-[43px] font-bold leading-[1.12] tracking-[-0.04em] text-[#191631]">
            My learning
          </h1>
          <p className="text-[16px] text-[#625e77]">
            Good to see you, {user?.first_name || user?.full_name}. Pick up where you left off.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-[#625e77] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search your courses..."
            className="w-full h-10 pl-9 pr-3 rounded-[8px] border border-[#e6e2ee] bg-white text-sm"
          />
        </div>
      </div>

      {/* Deep Plum Continue Learning Feature Card (Matches Figma 3:30) */}
      {featuredEnr && tab === "all" && !q && (
        <div className="rounded-[16px] bg-[#24134d] p-[24px] sm:p-[26px] grid grid-cols-1 lg:grid-cols-12 gap-[28px] items-center">
          <div className="lg:col-span-7 space-y-[14px]">
            <span className="inline-flex items-center rounded-[6px] bg-[#d9cdfc] px-[8px] py-[6px] text-[11px] font-bold uppercase text-[#24134d]">
              CONTINUE LEARNING
            </span>
            <h2 className="text-[28px] sm:text-[35px] font-bold leading-[1.2] tracking-[-0.04em] text-white">
              {featuredEnr.course.title}
            </h2>
            <p className="text-[15px] sm:text-[16px] text-[#dcd2f1]">
              {featuredEnr.last_lesson_title
                ? `Next up: ${featuredEnr.last_lesson_title}`
                : `Progress: ${Math.round(featuredEnr.progress_pct)}% complete`}
            </p>
            <Button variant="plum" onClick={() => navigate(`/learn/${featuredEnr.course.slug}`)}>
              Resume lesson &nbsp;→
            </Button>
          </div>

          <div className="lg:col-span-5">
            <EditorialCourseCover
              eyebrow="FOLIO STUDIO / COURSE NOTES"
              headline={makeCourseCode(featuredEnr.course.title, featuredEnr.course.category_name, featuredEnr.course.id)}
              theme={pickCoverTheme(featuredEnr.course.category_name, featuredEnr.course.id)}
              customImageUrl={featuredEnr.course.thumbnail_url}
              className="h-[190px] sm:h-[230px] w-full rounded-[10px]"
            />
          </div>
        </div>
      )}

      {/* Enrolled Courses Header + Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-3">
          <h2 className="text-[24px] sm:text-[27px] font-bold text-[#191631]">Your courses</h2>
          <span className="text-[13px] font-semibold text-[#625e77]">{list.length} enrollments</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", label: "All courses" },
            { id: "in_progress", label: "In progress" },
            { id: "completed", label: "Completed" },
            { id: "archived", label: "Archived" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "bg-[#562bd7] text-white"
                  : "bg-[#f1eaff] text-[#562bd7] hover:bg-[#e5d9ff]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[20px]">
          {[1, 2, 3].map((i) => <div key={i} className="h-72 rounded-[14px] bg-white border border-[#e6e2ee] animate-pulse" />)}
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-12 text-center space-y-3">
          <BookOpen className="h-10 w-10 text-[#625e77] mx-auto" />
          <p className="text-base font-bold text-[#191631]">No courses in this view</p>
          <p className="text-sm text-[#625e77]">Explore the marketplace to enroll in a new course.</p>
          <Link to="/courses" className="inline-block"><Button>Explore courses →</Button></Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[20px]">
          {list.map((enr: { id: number; status: string; progress_pct: number; last_lesson_title: string; completed_at: string | null; course: Course }) => {
            const isCompleted = enr.status === "completed";
            return (
              <div key={enr.id} className="rounded-[14px] border border-[#e6e2ee] bg-white p-[22px] flex flex-col justify-between gap-[14px]">
                <div className="space-y-[14px]">
                  <div onClick={() => navigate(`/learn/${enr.course.slug}`)} className="cursor-pointer">
                    <EditorialCourseCover
                      eyebrow="FOLIO STUDIO / COURSE NOTES"
                      headline={makeCourseCode(enr.course.title, enr.course.category_name, enr.course.id)}
                      theme={pickCoverTheme(enr.course.category_name, enr.course.id)}
                      customImageUrl={enr.course.thumbnail_url}
                      className="h-[150px] w-full rounded-[10px]"
                    />
                  </div>
                  <h3 className="text-[20px] font-bold leading-[27px] text-[#191631] line-clamp-1">
                    {enr.course.title}
                  </h3>

                  {isCompleted ? (
                    <p className="text-[13px] text-[#625e77]">
                      Completed · {enr.completed_at ? new Date(enr.completed_at).toLocaleDateString() : "Certificate ready"}
                    </p>
                  ) : (
                    <>
                      <p className="text-[13px] text-[#625e77]">
                        {Math.round(enr.progress_pct)}% completed {enr.last_lesson_title ? `· ${enr.last_lesson_title}` : ""}
                      </p>
                      <div className="h-[6px] rounded-[5px] bg-[#f1eaff] overflow-hidden">
                        <div className="h-full bg-[#562bd7] rounded-[5px]" style={{ width: `${Math.min(100, enr.progress_pct)}%` }} />
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {isCompleted ? (
                    <>
                      <Button variant="secondary" size="sm" onClick={() => navigate("/learner/certificates")}>
                        View certificate
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => navigate(`/learn/${enr.course.slug}`)}>
                        Revisit
                      </Button>
                    </>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/learn/${enr.course.slug}`)}>
                      Resume course
                    </Button>
                  )}
                  <button
                    onClick={() => handleToggleArchive(enr.id)}
                    title={enr.status === "archived" ? "Unarchive" : "Archive"}
                    className="ml-auto p-2 rounded-[8px] border border-[#e6e2ee] text-[#625e77] hover:text-[#191631] hover:bg-[#faf9fd]"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
