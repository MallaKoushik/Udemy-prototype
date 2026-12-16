export type UserRole = "SUPER_ADMIN" | "LEARNER";

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: UserRole;
  avatar_url: string;
  headline: string;
  bio: string;
  phone: string;
  organization: string;
  job_title: string;
  location: string;
  is_active: boolean;
  is_email_verified: boolean;
  notification_preferences: Record<string, boolean>;
  last_active_at: string | null;
  created_at: string;
}

export interface PlatformSettings {
  id: number;
  company_name: string;
  tagline: string;
  logo_url: string;
  primary_color: string;
  primary_hover_color: string;
  secondary_bg_color: string;
  announcement_text: string;
  announcement_active: boolean;
  announcement_link: string;
  hero_slides: Array<{
    id: string;
    badge: string;
    title: string;
    subtitle: string;
    cta_text: string;
    cta_link: string;
    secondary_cta_text?: string;
    secondary_cta_link?: string;
    accent?: string;
  }>;
  learning_benefits: Array<{ title: string; description: string; icon: string }>;
  testimonials: Array<{ id: string; name: string; role: string; quote: string; course: string; is_demo: boolean }>;
  about_us: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  terms_and_conditions: string;
  privacy_policy: string;
  footer_links: {
    company: Array<{ label: string; path: string }>;
    marketplace: Array<{ label: string; path: string }>;
    legal: Array<{ label: string; path: string }>;
  };
  refund_policy_days: number;
  revoke_access_on_refund: boolean;
}

export interface FAQItem {
  id: number;
  question: string;
  answer: string;
  order: number;
  is_active: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  parent: number | null;
  is_featured: boolean;
  display_order: number;
  course_count?: number;
  subcategories?: Category[];
}

export interface Lesson {
  id: number;
  section?: number;
  title: string;
  lesson_type: "video" | "text" | "quiz" | "assignment";
  order: number;
  video_url: string;
  duration_minutes: number;
  duration_seconds: number;
  text_content: string;
  is_free_preview: boolean;
  is_mandatory: boolean;
  quiz: number | null;
  assignment: number | null;
}

export interface CourseSection {
  id: number;
  course?: number;
  title: string;
  order: number;
  lessons: Lesson[];
}

export interface CourseResource {
  id: number;
  course: number;
  lesson: number | null;
  title: string;
  file_url: string;
  file_type: string;
  file_size_label: string;
}

export interface CourseReview {
  id: number;
  course: number;
  course_title?: string;
  user: number;
  user_name: string;
  user_avatar: string;
  rating: number;
  title: string;
  comment: string;
  is_visible: boolean;
  is_reported: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface Course {
  id: number;
  title: string;
  slug: string;
  subtitle: string;
  description?: string;
  category: number | null;
  category_name: string;
  category_slug: string;
  provider_name: string;
  thumbnail_url: string;
  preview_video_url: string;
  level: string;
  language: string;
  price: string;
  original_price: string;
  is_free: boolean;
  status: "draft" | "published" | "archived";
  is_featured: boolean;
  is_bestseller: boolean;
  is_trending: boolean;
  learning_objectives: string[];
  requirements?: string[];
  target_audience?: string[];
  skills: string[];
  duration_minutes: number;
  certificate_enabled: boolean;
  min_completion_pct?: number;
  require_quiz_pass?: boolean;
  rating_avg: string;
  review_count: number;
  enrollment_count: number;
  lesson_count: number;
  section_count: number;
  is_enrolled: boolean;
  in_wishlist: boolean;
  in_cart?: boolean;
  sections?: CourseSection[];
  resources?: CourseResource[];
  announcements?: Array<{ id: number; title: string; content: string; created_at: string }>;
  reviews?: CourseReview[];
  rating_breakdown?: Record<string, number>;
  related_courses?: Course[];
  created_at: string;
  updated_at: string;
}

export interface CartData {
  items: Array<{ id: number; course: Course; added_at: string }>;
  item_count: number;
  coupon: {
    id: number;
    code: string;
    discount_type: "percentage" | "fixed";
    discount_value: string;
  } | null;
  original_total: string;
  subtotal: string;
  discount_amount: string;
  total_amount: string;
}

export interface Order {
  id: number;
  order_number: string;
  user: number;
  coupon_code: string;
  subtotal: string;
  discount_amount: string;
  total_amount: string;
  status: string;
  billing_name: string;
  billing_email: string;
  billing_country: string;
  billing_organization: string;
  has_pending_refund: boolean;
  items: Array<{
    id: number;
    course: number | null;
    course_slug: string;
    course_thumbnail: string;
    course_title: string;
    price_paid: string;
    original_price: string;
  }>;
  payments: Array<{
    id: number;
    gateway: string;
    payment_method: string;
    transaction_ref: string;
    amount: string;
    status: string;
    is_simulated: boolean;
    created_at: string;
  }>;
  created_at: string;
}

export interface Certificate {
  id: number;
  certificate_id: string;
  user: number;
  user_email: string;
  course: number;
  course_slug: string;
  learner_name: string;
  course_title: string;
  issued_at: string;
  is_revoked: boolean;
  revoked_reason: string;
}
