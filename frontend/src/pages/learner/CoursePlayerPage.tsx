import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  FileText,
  Maximize2,
  Pause,
  Play,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api, getErrorMessage, refreshSignedMediaUrl, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { usePlatform } from "@/context/PlatformContext";
import { useToast } from "@/components/ui/ToastProvider";
import { Course, CourseSection, Lesson } from "@/types";
import { formatSeconds } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

interface PlayerPayload {
  course: Course;
  enrollment: { id: number; status: string; progress_pct: number; last_lesson_id: number | null };
  lesson_progress: Record<string, { is_completed: boolean; watched_seconds: number; last_position_seconds: number }>;
  notes: Array<{ id: number; lesson: number; lesson_title: string; content: string; timestamp_seconds: number; created_at: string }>;
  bookmarked_lesson_ids: number[];
  quizzes: Array<{ id: number; title: string; description: string; quiz_type: string; time_limit_minutes: number; passing_score_pct: number; max_attempts: number; attempts_used: number; best_score: number | null; passed: boolean }>;
  assignments: Array<{ id: number; title: string; instructions: string; max_marks: number; passing_marks: number; submission: { id: number; submission_text: string; status: string; score: number | null; feedback: string } | null }>;
  certificate: { certificate_id: string; issued_at: string; is_revoked: boolean } | null;
}

export const CoursePlayerPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { settings } = usePlatform();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const videoRef = useRef<HTMLVideoElement>(null);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [refreshedVideoUrls, setRefreshedVideoUrls] = useState<Record<number, string>>({});
  const [activeTab, setActiveTab] = useState<"overview" | "notes" | "resources" | "assessments" | "announcements">("overview");

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(12);
  const [playbackRate, setPlaybackRate] = useState(1);

  const [noteInput, setNoteInput] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");
  const [assignTexts, setAssignTexts] = useState<Record<number, string>>({});

  const { data, isLoading, error } = useQuery<PlayerPayload>({
    queryKey: ["course-player", slug],
    queryFn: async () => (await api.get(`/learner/courses/${slug}/player/`)).data,
    enabled: !!slug,
  });

  const flatLessons = useMemo(() => {
    const list: Array<Lesson & { sectionTitle: string; sectionIdx: number }> = [];
    (data?.course?.sections || []).forEach((sec: CourseSection, sIdx) => {
      sec.lessons.forEach((lsn) => list.push({ ...lsn, sectionTitle: sec.title, sectionIdx: sIdx + 1 }));
    });
    return list;
  }, [data]);

  useEffect(() => {
    if (flatLessons.length > 0 && !activeLesson) {
      const resumeId = data?.enrollment?.last_lesson_id;
      const found = flatLessons.find((l) => l.id === resumeId) || flatLessons[0];
      setActiveLesson(found);
    }
  }, [flatLessons, activeLesson, data]);

  useEffect(() => {
    if (activeLesson && videoRef.current && data?.lesson_progress) {
      const savedPos = data.lesson_progress[String(activeLesson.id)]?.last_position_seconds || 0;
      if (savedPos > 0) {
        videoRef.current.currentTime = savedPos;
        setCurrentTime(savedPos);
      } else {
        setCurrentTime(0);
      }
      setIsPlaying(false);
    }
  }, [activeLesson?.id]);

  const syncProgress = async (lessonId: number, posSeconds: number, deltaWatch: number, markComplete?: boolean) => {
    try {
      const res = await api.post(`/learner/lessons/${lessonId}/progress/`, {
        last_position_seconds: Math.floor(posSeconds),
        watched_delta_seconds: Math.floor(deltaWatch),
        is_completed: markComplete,
      });
      queryClient.invalidateQueries({ queryKey: ["course-player", slug] });
      queryClient.invalidateQueries({ queryKey: ["learner-enrollments"] });
      queryClient.invalidateQueries({ queryKey: ["learner-dashboard"] });
      if (res.data.certificate_issued) {
        toast({
          title: "Certificate Issued!",
          description: `Credential ${res.data.certificate_id} is ready in Certificates.`,
          type: "success",
        });
      }
    } catch {
      // silent sync
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play();
      setIsPlaying(true);
    } else {
      v.pause();
      setIsPlaying(false);
      if (activeLesson) syncProgress(activeLesson.id, v.currentTime, 2);
    }
  };

  const handleToggleComplete = async (lesson: Lesson) => {
    const currentlyDone = !!data?.lesson_progress[String(lesson.id)]?.is_completed;
    await syncProgress(lesson.id, currentTime, currentlyDone ? 0 : 30, !currentlyDone);
    toast({ title: !currentlyDone ? "Lesson completed" : "Marked incomplete", type: "success" });
  };

  const handleToggleBookmark = async (lessonId: number) => {
    const res = await api.post("/learner/bookmarks/", { lesson_id: lessonId });
    queryClient.invalidateQueries({ queryKey: ["course-player", slug] });
    toast({ title: res.data.detail, type: "info" });
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim() || !activeLesson || !data) return;
    await api.post("/learner/notes/", {
      course: data.course.id,
      lesson: activeLesson.id,
      content: noteInput.trim(),
      timestamp_seconds: Math.floor(videoRef.current?.currentTime || currentTime || 0),
    });
    setNoteInput("");
    queryClient.invalidateQueries({ queryKey: ["course-player", slug] });
    toast({ title: "Note saved", type: "success" });
  };

  const handleUpdateNote = async (noteId: number) => {
    await api.patch(`/learner/notes/${noteId}/`, { content: editingNoteText });
    setEditingNoteId(null);
    queryClient.invalidateQueries({ queryKey: ["course-player", slug] });
    toast({ title: "Note updated", type: "success" });
  };

  const handleDeleteNote = async (noteId: number) => {
    await api.delete(`/learner/notes/${noteId}/`);
    queryClient.invalidateQueries({ queryKey: ["course-player", slug] });
    toast({ title: "Note deleted", type: "info" });
  };

  const jumpToTimestamp = (lessonId: number, secs: number) => {
    const target = flatLessons.find((l) => l.id === lessonId);
    if (target && target.id !== activeLesson?.id) setActiveLesson(target);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.currentTime = secs;
        videoRef.current.play();
        setIsPlaying(true);
      }
    }, 150);
  };

  const handleSubmitAssignment = async (assignmentId: number) => {
    const text = (assignTexts[assignmentId] || "").trim();
    if (!text) return;
    try {
      await api.post(`/learner/assignments/${assignmentId}/submit/`, { submission_text: text });
      queryClient.invalidateQueries({ queryKey: ["course-player", slug] });
      toast({ title: "Assignment Submitted", type: "success" });
    } catch (err) {
      toast({ title: "Submission error", description: getErrorMessage(err), type: "error" });
    }
  };

  if (isLoading) {
    return <div className="min-h-screen bg-[#f9f9fc] flex items-center justify-center text-[#191631] font-semibold">Loading lesson player...</div>;
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#f9f9fc] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-lg font-bold text-[#191631]">Unable to open course player</p>
        <p className="text-sm text-[#625e77]">{getErrorMessage(error, "Ensure you are enrolled in this course.")}</p>
        <Link to="/learner/my-learning"><Button>Back to My learning</Button></Link>
      </div>
    );
  }

  const { course, enrollment, lesson_progress, notes, bookmarked_lesson_ids, quizzes, assignments, certificate } = data;
  const activeIdx = flatLessons.findIndex((l) => l.id === activeLesson?.id);
  const prevLesson = activeIdx > 0 ? flatLessons[activeIdx - 1] : null;
  const nextLesson = activeIdx >= 0 && activeIdx < flatLessons.length - 1 ? flatLessons[activeIdx + 1] : null;
  const isLessonComplete = activeLesson ? !!lesson_progress[String(activeLesson.id)]?.is_completed : false;
  const isBookmarked = activeLesson ? bookmarked_lesson_ids.includes(activeLesson.id) : false;
  const completedLessonsCount = flatLessons.filter((l) => lesson_progress[String(l.id)]?.is_completed).length;

  return (
    <div className="min-h-screen bg-[#f9f9fc] flex flex-col">
      {/* Top Learner Nav (Matches Figma 2:33) */}
      <header className="h-[72px] bg-white border-b border-[#e6e2ee] px-4 sm:px-8 lg:px-[54px] flex items-center justify-between gap-[14px] sticky top-0 z-40">
        <div className="flex items-center gap-[14px]">
          <Link to="/" className="flex items-center gap-[9px] shrink-0">
            <div className="bg-[#562bd7] flex items-center justify-center p-[7px] rounded-[6px]">
              <span className="font-bold text-[11px] leading-[15px] text-white">◈</span>
            </div>
            <span className="font-bold text-[26px] leading-[35px] text-[#191631]">{settings?.company_name || "folio."}</span>
          </Link>
          <nav className="hidden md:flex items-center gap-2 ml-2">
            <Link to="/learner/my-learning" className="px-3 py-2 rounded-[8px] text-[14px] font-semibold text-[#191631] hover:bg-[#faf9fd]">My learning</Link>
            <Link to="/learner/wishlist" className="px-3 py-2 rounded-[8px] text-[14px] font-semibold text-[#191631] hover:bg-[#faf9fd]">Saved courses</Link>
            <Link to="/learner/certificates" className="px-3 py-2 rounded-[8px] text-[14px] font-semibold text-[#191631] hover:bg-[#faf9fd]">Certificates</Link>
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/courses" className="hidden sm:inline-flex text-[14px] font-semibold text-[#191631] hover:text-[#562bd7]">
            Explore marketplace &nbsp;↗
          </Link>
          <Link to="/learner/profile" className="bg-[#f1eaff] text-[#562bd7] px-3.5 py-2 rounded-[8px] text-[14px] font-semibold">
            {user?.full_name || "Learner"}
          </Link>
        </div>
      </header>

      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-[104px] pt-[38px] pb-[48px] space-y-[24px]">
        <div className="flex items-center justify-between">
          <Link to="/learner/my-learning" className="inline-flex items-center gap-2 p-2 rounded-[8px] text-[14px] font-semibold text-[#191631] hover:bg-white">
            ← &nbsp;My learning
          </Link>
          {certificate && (
            <Link to="/learner/certificates">
              <Badge variant="success"><Award className="h-3.5 w-3.5 mr-1" /> Certificate ready</Badge>
            </Link>
          )}
        </div>

        {/* Two-column Split: Left Lesson Storyboard/Player + Right Course Content (Matches Figma 3:113) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[24px] items-start">
          {/* Left Lesson Content */}
          <div className="lg:col-span-8 space-y-[17px]">
            {/* Deep Plum Storyboard & Video Player Card (Matches Figma 3:115) */}
            <div className="rounded-[14px] bg-[#24134d] p-[24px] sm:p-[30px] text-white space-y-[16px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center rounded-[6px] bg-[#d9cdfc] px-[8px] py-[6px] text-[11px] font-bold uppercase text-[#24134d]">
                  MODULE {String((activeLesson as { sectionIdx?: number })?.sectionIdx || 1).padStart(2, "0")} / LESSON {String(activeIdx + 1).padStart(2, "0")}
                </span>
                <span className="text-xs font-semibold text-[#dcd2f1] truncate max-w-xs">{course.title}</span>
              </div>

              {activeLesson?.lesson_type === "video" ? (
                <>
                  <div className="space-y-1">
                    <h1 className="text-[28px] sm:text-[38px] font-bold leading-[1.15] tracking-[-0.04em]">
                      {activeLesson.title}
                    </h1>
                  </div>
                  <div className="relative rounded-[10px] overflow-hidden bg-black border border-white/10">
                    <video
                      ref={videoRef}
                      src={resolveMediaUrl((activeLesson && refreshedVideoUrls[activeLesson.id]) || activeLesson.video_url || course.preview_video_url)}
                      onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
                      onLoadedMetadata={() => setDuration(videoRef.current?.duration || 12)}
                      onError={async () => {
                        if (!activeLesson || refreshedVideoUrls[activeLesson.id]) return;
                        try {
                          const fresh = await refreshSignedMediaUrl({ lesson_id: activeLesson.id });
                          if (fresh) {
                            setRefreshedVideoUrls((p) => ({ ...p, [activeLesson.id]: fresh }));
                          }
                        } catch {
                          // Leave existing source untouched if refresh fails
                        }
                      }}
                      onEnded={() => {
                        setIsPlaying(false);
                        if (activeLesson) syncProgress(activeLesson.id, duration, 5, true);
                      }}
                      onClick={togglePlay}
                      className="w-full aspect-video cursor-pointer"
                    />
                  </div>
                  {/* Custom Storyboard Controls (Matches Figma 3:127) */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      onClick={togglePlay}
                      className="bg-[#3d2a61] hover:bg-[#4f377b] px-4 py-2.5 rounded-[8px] text-[14px] font-semibold flex items-center gap-2 transition-colors"
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                      {isPlaying ? "Pause lesson" : "Play lesson"}
                    </button>

                    <input
                      type="range"
                      min={0}
                      max={duration || 12}
                      step={0.5}
                      value={currentTime}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setCurrentTime(val);
                        if (videoRef.current) videoRef.current.currentTime = val;
                      }}
                      className="flex-1 accent-[#d9cdfc] cursor-pointer"
                    />

                    <select
                      value={playbackRate}
                      onChange={(e) => {
                        const r = parseFloat(e.target.value);
                        setPlaybackRate(r);
                        if (videoRef.current) videoRef.current.playbackRate = r;
                      }}
                      className="bg-[#3d2a61] text-xs font-semibold rounded-[6px] px-2 py-1.5 border border-white/10"
                    >
                      {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                        <option key={r} value={r}>{r}x</option>
                      ))}
                    </select>

                    <button
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.muted = !isMuted;
                          setIsMuted(!isMuted);
                        }
                      }}
                      className="p-2 rounded-[6px] bg-[#3d2a61] hover:bg-[#4f377b]"
                      aria-label="Mute"
                    >
                      {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>

                    <button
                      onClick={() => videoRef.current?.requestFullscreen?.()}
                      className="p-2 rounded-[6px] bg-[#3d2a61] hover:bg-[#4f377b]"
                      aria-label="Fullscreen"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>

                    <span className="text-[13px] font-semibold text-[#dcd2f1] ml-auto">
                      {formatSeconds(currentTime)} / {formatSeconds(duration)}
                    </span>
                  </div>
                </>
              ) : activeLesson?.lesson_type === "text" ? (
                <div className="bg-white text-[#191631] rounded-[10px] p-6 space-y-3">
                  <h2 className="text-2xl font-bold">{activeLesson.title}</h2>
                  <div className="prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: activeLesson.text_content }} />
                </div>
              ) : activeLesson?.lesson_type === "quiz" ? (
                <div className="py-8 text-center space-y-4">
                  <ClipboardCheck className="h-12 w-12 text-[#d9cdfc] mx-auto" />
                  <h2 className="text-3xl font-bold">{activeLesson.title}</h2>
                  <p className="text-[#dcd2f1] text-sm">Take the interactive assessment to verify mastery and unlock your certificate.</p>
                  <Button variant="plum" onClick={() => navigate(`/learner/assessments?quizId=${activeLesson.quiz}`)}>
                    Start knowledge check &nbsp;→
                  </Button>
                </div>
              ) : (
                <div className="py-8 text-center space-y-4">
                  <FileText className="h-12 w-12 text-[#d9cdfc] mx-auto" />
                  <h2 className="text-3xl font-bold">{activeLesson?.title}</h2>
                  <p className="text-[#dcd2f1] text-sm">Open the Assessments tab below to submit your capstone assignment.</p>
                  <Button variant="plum" onClick={() => setActiveTab("assessments")}>Open assignment</Button>
                </div>
              )}
            </div>

            {/* Lesson Title + Primary Next/Complete Action Row (Matches Figma 3:131) */}
            {activeLesson && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <h2 className="text-[22px] sm:text-[24px] font-bold text-[#191631]">
                  {String(activeIdx + 1).padStart(2, "0")}. {activeLesson.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant={isLessonComplete ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => handleToggleComplete(activeLesson)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isLessonComplete ? "Completed" : "Mark complete"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleToggleBookmark(activeLesson.id)}>
                    <Bookmark className={`h-4 w-4 ${isBookmarked ? "fill-[#562bd7] text-[#562bd7]" : ""}`} />
                  </Button>
                  {prevLesson && (
                    <Button variant="outline" size="sm" onClick={() => setActiveLesson(prevLesson)}>← Prev</Button>
                  )}
                  {nextLesson ? (
                    <Button size="sm" onClick={() => setActiveLesson(nextLesson)}>
                      Continue to next lesson &nbsp;→
                    </Button>
                  ) : quizzes[0] ? (
                    <Button size="sm" onClick={() => navigate(`/learner/assessments?quizId=${quizzes[0].id}`)}>
                      Continue to knowledge check &nbsp;→
                    </Button>
                  ) : null}
                </div>
              </div>
            )}

            {/* Tabs (Overview, Notes, Resources, Assessments, Announcements) */}
            <div className="rounded-[14px] border border-[#e6e2ee] bg-white overflow-hidden">
              <div className="border-b border-[#e6e2ee] px-5 flex gap-5 overflow-x-auto no-scrollbar">
                {[
                  { id: "overview", label: "Overview" },
                  { id: "notes", label: `Notes (${notes.length})` },
                  { id: "resources", label: `Resources (${(course.resources || []).length})` },
                  { id: "assessments", label: `Assessments (${quizzes.length + assignments.length})` },
                  { id: "announcements", label: `Announcements (${(course.announcements || []).length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id as typeof activeTab)}
                    className={`py-3.5 text-[14px] font-semibold border-b-2 whitespace-nowrap ${
                      activeTab === t.id ? "border-[#562bd7] text-[#562bd7]" : "border-transparent text-[#625e77] hover:text-[#191631]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="p-5">
                {activeTab === "overview" && (
                  <div className="space-y-3">
                    <h3 className="text-[16px] font-bold text-[#191631]">Overview</h3>
                    <p className="text-[15px] text-[#625e77] leading-relaxed">{course.description}</p>
                  </div>
                )}

                {activeTab === "notes" && (
                  <div className="space-y-4">
                    <form onSubmit={handleAddNote} className="flex gap-2">
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder={`Add a note at ${formatSeconds(currentTime)}...`}
                        className="flex-1 h-10 px-3 rounded-[8px] border border-[#e6e2ee] text-sm"
                      />
                      <Button type="submit" size="sm"><Plus className="h-4 w-4" /> Save note</Button>
                    </form>
                    <div className="space-y-2.5">
                      {notes.length === 0 ? (
                        <p className="text-sm text-[#625e77]">No notes saved yet.</p>
                      ) : (
                        notes.map((n) => (
                          <div key={n.id} className="rounded-[10px] border border-[#e6e2ee] p-3.5 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <button onClick={() => jumpToTimestamp(n.lesson, n.timestamp_seconds)} className="text-xs font-bold text-[#562bd7] hover:underline">
                                <span className="px-2 py-0.5 rounded-[5px] bg-[#f1eaff] mr-2">{formatSeconds(n.timestamp_seconds)}</span>
                                {n.lesson_title}
                              </button>
                              <div className="flex items-center gap-2">
                                <button onClick={() => { setEditingNoteId(n.id); setEditingNoteText(n.content); }} className="text-[#625e77] hover:text-[#562bd7]"><Edit3 className="h-3.5 w-3.5" /></button>
                                <button onClick={() => handleDeleteNote(n.id)} className="text-[#625e77] hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                              </div>
                            </div>
                            {editingNoteId === n.id ? (
                              <div className="flex gap-2">
                                <input type="text" value={editingNoteText} onChange={(e) => setEditingNoteText(e.target.value)} className="flex-1 h-8 px-2.5 rounded border border-[#e6e2ee] text-xs" />
                                <Button size="sm" onClick={() => handleUpdateNote(n.id)}>Save</Button>
                              </div>
                            ) : (
                              <p className="text-sm text-[#191631]">{n.content}</p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {activeTab === "resources" && (
                  <div className="space-y-3">
                    {(course.resources || []).map((r) => (
                      <div key={r.id} className="flex items-center justify-between rounded-[10px] border border-[#e6e2ee] p-3.5">
                        <div className="flex items-center gap-3">
                          <FileText className="h-5 w-5 text-[#562bd7]" />
                          <div>
                            <p className="text-sm font-semibold text-[#191631]">{r.title}</p>
                            <p className="text-xs text-[#625e77]">{r.file_type} · {r.file_size_label}</p>
                          </div>
                        </div>
                        <a href={resolveMediaUrl(r.file_url)} target="_blank" rel="noreferrer" download>
                          <Button variant="secondary" size="sm"><Download className="h-4 w-4" /> Download</Button>
                        </a>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "assessments" && (
                  <div className="space-y-5">
                    {quizzes.map((qz) => (
                      <div key={qz.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[10px] border border-[#e6e2ee] p-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-[#191631]">{qz.title}</p>
                            <Badge variant={qz.passed ? "success" : "default"}>
                              {qz.passed ? `Passed (${qz.best_score}%)` : `Pass: ${qz.passing_score_pct}%`}
                            </Badge>
                          </div>
                          <p className="text-xs text-[#625e77] mt-1">{qz.time_limit_minutes} mins · Attempts: {qz.attempts_used}/{qz.max_attempts}</p>
                        </div>
                        <Button size="sm" onClick={() => navigate(`/learner/assessments?quizId=${qz.id}`)}>
                          {qz.attempts_used > 0 ? "Retake / View" : "Start quiz"}
                        </Button>
                      </div>
                    ))}
                    {assignments.map((asn) => (
                      <div key={asn.id} className="rounded-[10px] border border-[#e6e2ee] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-bold text-[#191631]">{asn.title}</p>
                          {asn.submission && <Badge variant={asn.submission.status === "graded" ? "success" : "warning"}>{asn.submission.status}</Badge>}
                        </div>
                        <p className="text-xs text-[#625e77]">{asn.instructions}</p>
                        <textarea
                          rows={3}
                          value={assignTexts[asn.id] ?? asn.submission?.submission_text ?? ""}
                          onChange={(e) => setAssignTexts((p) => ({ ...p, [asn.id]: e.target.value }))}
                          placeholder="Write your assignment submission..."
                          className="w-full p-3 rounded-[8px] border border-[#e6e2ee] text-sm"
                        />
                        <Button size="sm" onClick={() => handleSubmitAssignment(asn.id)}>Submit assignment</Button>
                      </div>
                    ))}
                  </div>
                )}

                {activeTab === "announcements" && (
                  <div className="space-y-3">
                    {(course.announcements || []).map((a) => (
                      <div key={a.id} className="rounded-[10px] border border-[#e6e2ee] p-4">
                        <p className="text-sm font-bold text-[#191631]">{a.title}</p>
                        <p className="text-xs text-[#625e77] mt-1">{new Date(a.created_at).toLocaleDateString()}</p>
                        <p className="text-sm text-[#191631] mt-2">{a.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Course Content Card (Matches Figma 3:137) */}
          <aside className="lg:col-span-4 rounded-[14px] border border-[#e6e2ee] bg-white p-[22px] space-y-[14px] sticky top-24">
            <h3 className="text-[22px] font-bold leading-[30px] text-[#191631]">Course content</h3>
            <p className="text-[13px] text-[#625e77]">
              {completedLessonsCount} of {flatLessons.length} lessons completed ({Math.round(enrollment.progress_pct)}%)
            </p>
            <div className="h-[6px] rounded-[5px] bg-[#f1eaff] overflow-hidden">
              <div className="h-full bg-[#562bd7] rounded-[5px]" style={{ width: `${Math.min(100, enrollment.progress_pct)}%` }} />
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {flatLessons.map((lsn, idx) => {
                const done = !!lesson_progress[String(lsn.id)]?.is_completed;
                const isCurrent = activeLesson?.id === lsn.id;
                const num = String(idx + 1).padStart(2, "0");
                return (
                  <button
                    key={lsn.id}
                    onClick={() => setActiveLesson(lsn)}
                    className={`w-full text-left p-[11px] rounded-[8px] text-[14px] font-semibold leading-[19px] transition-colors flex items-center gap-2.5 ${
                      isCurrent
                        ? "bg-[#f1eaff] text-[#562bd7]"
                        : "bg-[#f8f7fc] text-[#625e77] hover:bg-[#f1eaff]/50 hover:text-[#191631]"
                    }`}
                  >
                    <span className="shrink-0 w-4 text-center">{done ? "✓" : isCurrent ? "●" : "○"}</span>
                    <span className="truncate">{num} &nbsp;{lsn.title}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
