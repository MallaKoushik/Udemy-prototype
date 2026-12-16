import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Award, BookOpen, CheckCircle2, Clock, PlayCircle, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Course } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { CourseCard } from "@/components/marketplace/CourseCard";

export const LearnerDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ["learner-dashboard"],
    queryFn: async () => (await api.get("/learner/dashboard/")).data,
  });

  if (isLoading) {
    return <div className="h-64 rounded-[14px] bg-white border border-[#e6e2ee] animate-pulse" />;
  }

  const stats = data?.stats || {};
  const kpiCards = [
    { label: "Enrolled courses", value: stats.enrolled_courses ?? 0, icon: BookOpen },
    { label: "Completed courses", value: stats.completed_courses ?? 0, icon: CheckCircle2 },
    { label: "Learning hours", value: `${stats.learning_hours ?? 0}h`, icon: Clock },
    { label: "Avg quiz score", value: `${stats.avg_quiz_score ?? 0}%`, icon: TrendingUp },
    { label: "Certificates", value: stats.certificates_earned ?? 0, icon: Award },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-[14px] bg-white border border-[#e6e2ee] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase text-[#562bd7]">LEARNER WORKSPACE / OVERVIEW</p>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-[-0.03em] text-[#191631]">
            Welcome back, {user?.first_name || user?.full_name}
          </h1>
          <p className="text-sm text-[#625e77]">
            {user?.organization ? `${user.organization} · ` : ""}Track your courses, weekly study minutes, and earned credentials.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link to="/learner/my-learning"><Button>My learning</Button></Link>
          <Link to="/courses"><Button variant="secondary">Explore courses</Button></Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-[12px] border border-[#e6e2ee] bg-white p-[18px]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-semibold text-[#625e77]">{k.label}</span>
                <Icon className="h-4 w-4 text-[#562bd7]" />
              </div>
              <p className="text-[28px] font-bold tracking-[-0.03em] text-[#191631]">{k.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-bold text-[#191631]">Continue learning</h2>
            <Link to="/learner/my-learning" className="text-xs font-semibold text-[#562bd7] hover:underline">
              View all →
            </Link>
          </div>
          {(data?.continue_learning || []).length === 0 ? (
            <div className="p-6 text-center bg-[#faf9fd] rounded-[10px]">
              <p className="text-sm text-[#625e77]">You haven&apos;t enrolled in any courses yet.</p>
              <Link to="/courses" className="mt-3 inline-block"><Button size="sm">Explore courses</Button></Link>
            </div>
          ) : (
            <div className="space-y-3">
              {(data?.continue_learning || []).map((enr: { id: number; progress_pct: number; last_lesson_title: string; status: string; course: Course }) => (
                <div key={enr.id} className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-[10px] border border-[#e6e2ee] hover:bg-[#faf9fd]">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#191631] truncate">{enr.course.title}</p>
                    <p className="text-xs text-[#625e77] truncate mt-0.5">
                      {enr.last_lesson_title ? `Next: ${enr.last_lesson_title}` : "Ready to start"}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex-1 h-[6px] bg-[#f1eaff] rounded-[5px] overflow-hidden">
                        <div className="h-full bg-[#562bd7] rounded-[5px]" style={{ width: `${Math.min(100, enr.progress_pct)}%` }} />
                      </div>
                      <span className="text-xs font-bold text-[#191631]">{Math.round(enr.progress_pct)}%</span>
                    </div>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => navigate(`/learn/${enr.course.slug}`)}>
                    <PlayCircle className="h-4 w-4" /> Resume
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-[14px] border border-[#e6e2ee] bg-white p-5 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-[18px] font-bold text-[#191631]">Weekly activity</h2>
            <p className="text-xs text-[#625e77]">Minutes studied over the past 7 days</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.weekly_activity || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e6e2ee" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#625e77" }} />
                <YAxis tick={{ fontSize: 12, fill: "#625e77" }} />
                <Tooltip />
                <Bar dataKey="minutes" name="Minutes" fill="#562bd7" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {(data?.recent_quizzes || []).length > 0 && (
        <div className="rounded-[14px] border border-[#e6e2ee] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-bold text-[#191631]">Recent assessment performance</h2>
            <Link to="/learner/assessments" className="text-xs font-semibold text-[#562bd7] hover:underline">
              All assessments →
            </Link>
          </div>
          <div className="divide-y divide-[#e6e2ee]">
            {data.recent_quizzes.map((q: { id: number; quiz_title: string; course_title: string; percentage: number; passed: boolean }) => (
              <div key={q.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div>
                  <p className="font-semibold text-[#191631]">{q.quiz_title}</p>
                  <p className="text-xs text-[#625e77]">{q.course_title}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#191631]">{q.percentage}%</span>
                  <Badge variant={q.passed ? "success" : "danger"}>{q.passed ? "Passed" : "Try again"}</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(data?.recommended_courses || []).length > 0 && (
        <div className="space-y-4">
          <h2 className="text-[20px] font-bold text-[#191631]">Recommended for you</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[18px]">
            {data.recommended_courses.slice(0, 3).map((c: Course) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
