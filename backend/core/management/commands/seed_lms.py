import html
import random
import uuid
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from assessments.models import Assignment, AssignmentSubmission, Question, QuestionOption, Quiz, QuizAttempt
from commerce.models import Certificate, Coupon, Order, OrderItem, Payment, RefundRequest
from core.models import AuditLog, FAQ, MediaAsset, Notification, PlatformSettings, SupportMessage, SupportTicket
from courses.models import (
    CareerPath,
    Category,
    Course,
    CourseAnnouncement,
    CourseNote,
    CourseResource,
    CourseReview,
    CourseSection,
    Enrollment,
    LearningActivity,
    Lesson,
    LessonBookmark,
    LessonProgress,
    WishlistItem,
)
from services.pdf_generator import generate_course_resource_pdf
from users.models import User


PALETTES = {
    "Web Development": ("#4C1D95", "#6D28D9", "#EDE9FE"),
    "Artificial Intelligence": ("#312E81", "#4F46E5", "#E0E7FF"),
    "Machine Learning": ("#1E1B4B", "#6D28D9", "#EDE9FE"),
    "Data Science": ("#0F172A", "#2563EB", "#DBEAFE"),
    "Python Programming": ("#1E293B", "#7C3AED", "#F3E8FF"),
    "Java Programming": ("#3F1D38", "#9333EA", "#F3E8FF"),
    "Cybersecurity": ("#111827", "#DC2626", "#FEE2E2"),
    "Cloud Computing": ("#0C4A6E", "#0284C7", "#E0F2FE"),
    "Business Management": ("#1E293B", "#6D28D9", "#F5F3FF"),
    "Human Resources": ("#3B0764", "#9333EA", "#FAF5FF"),
    "Digital Marketing": ("#4C1D95", "#DB2777", "#FCE7F3"),
    "UI/UX Design": ("#2E1065", "#7C3AED", "#EDE9FE"),
    "Finance and Accounting": ("#064E3B", "#059669", "#D1FAE5"),
    "Microsoft Excel": ("#14532D", "#16A34A", "#DCFCE7"),
    "Personal Development": ("#451A03", "#D97706", "#FEF3C7"),
}


def _generate_svg_thumbnail(slug: str, title: str, category_name: str, level: str) -> str:
    thumb_dir = Path(settings.MEDIA_ROOT) / "thumbnails"
    thumb_dir.mkdir(parents=True, exist_ok=True)
    out_path = thumb_dir / f"{slug}.svg"

    bg1, accent, pill_bg = PALETTES.get(category_name, ("#2E1065", "#6D28D9", "#F5F3FF"))
    words = title.split()
    line1 = " ".join(words[:3])
    line2 = " ".join(words[3:6])
    if len(words) > 6:
        line2 += "..."

    safe_cat = html.escape(category_name.upper())
    safe_l1 = html.escape(line1)
    safe_l2 = html.escape(line2)
    safe_lvl = html.escape(level)

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{bg1}"/>
      <stop offset="100%" stop-color="{accent}"/>
    </linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#g)"/>
  <circle cx="560" cy="60" r="110" fill="#ffffff" fill-opacity="0.06"/>
  <circle cx="590" cy="300" r="140" fill="#ffffff" fill-opacity="0.05"/>
  <rect x="36" y="36" width="568" height="288" rx="12" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="1.5"/>
  <rect x="52" y="58" width="220" height="28" rx="4" fill="{pill_bg}" fill-opacity="0.95"/>
  <text x="64" y="77" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="{bg1}">{safe_cat[:24]}</text>
  <text x="52" y="155" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="700" fill="#FFFFFF">{safe_l1}</text>
  <text x="52" y="196" font-family="Inter, Arial, sans-serif" font-size="28" font-weight="600" fill="#E2E8F0">{safe_l2}</text>
  <rect x="52" y="268" width="110" height="28" rx="4" fill="#FFFFFF" fill-opacity="0.16"/>
  <text x="66" y="287" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600" fill="#FFFFFF">{safe_lvl}</text>
  <text x="588" y="287" text-anchor="end" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" fill-opacity="0.88">VertexLearn</text>
</svg>'''
    out_path.write_text(svg, encoding="utf-8")
    return f"/media/thumbnails/{slug}.svg"


class Command(BaseCommand):
    help = "Seeds the Enterprise LMS prototype with realistic demonstration data."

    def add_arguments(self, parser):
        parser.add_argument(
            "--allow-production",
            action="store_true",
            help="Allow seeding when LMS_DEMO_MODE is False (explicit opt-in).",
        )
        parser.add_argument(
            "--force-settings",
            action="store_true",
            help="Overwrite existing PlatformSettings branding fields with defaults.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEMO_MODE and not options["allow_production"]:
            raise CommandError(
                "Refusing to run demo seeder when LMS_DEMO_MODE=False. Pass --allow-production only if explicitly intended."
            )

        self.stdout.write("Seeding folio. Enterprise LMS prototype...")

        # 1. Platform Settings (preserve customized production settings unless newly created or --force-settings)
        if not PlatformSettings.objects.exists() or options["force_settings"]:
            ps = PlatformSettings.get_solo()
            ps.company_name = "folio."
            ps.tagline = "The skills studio"
            ps.primary_color = "#562bd7"
            ps.primary_hover_color = "#4620b8"
            ps.secondary_bg_color = "#f9f9fc"
            ps.save()

        # 2. FAQs
        faq_items = [
            ("How do I access a course after completing demo checkout?", "Once your simulated payment succeeds, the course appears immediately in My Learning with full video playback, downloadable guides, quizzes, and certificate tracking."),
            ("Are certificates verifiable and downloadable?", "Yes. Completing the required lessons and passing the course quiz automatically issues a unique Certificate ID with a downloadable PDF and public verification page."),
            ("Can I test coupon codes and refund workflows in this prototype?", "Yes. Apply demo coupons such as WELCOME20, PRO50, or FREEDEMO at checkout, and request a simulated refund anytime from your Purchase History."),
            ("Who authors the courses on this platform?", "All courses are published centrally by our enterprise learning organization via the Super Admin Portal, ensuring consistent quality and compliance."),
            ("Does my video progress persist across sessions?", "Yes. Your playback timestamp and completed lesson checkpoints are saved automatically to the database so you can resume right where you left off."),
        ]
        for idx, (q, a) in enumerate(faq_items):
            FAQ.objects.get_or_create(question=q, defaults={"answer": a, "order": idx + 1, "is_active": True})

        # 3. Categories (15 primary + subcategories)
        categories_spec = [
            ("Web Development", "Code2", ["React & Frontend", "Backend APIs", "Full-Stack Architecture"]),
            ("Artificial Intelligence", "Cpu", ["Generative AI", "Prompt Engineering", "AI Agents"]),
            ("Machine Learning", "BrainCircuit", ["Supervised Learning", "Deep Learning", "MLOps"]),
            ("Data Science", "BarChart3", ["Data Visualization", "Statistical Modeling", "Business Intelligence"]),
            ("Python Programming", "Terminal", ["Core Python", "Automation & Scripting", "Web Scraping"]),
            ("Java Programming", "Coffee", ["Java Core", "Spring Boot", "Enterprise Microservices"]),
            ("Cybersecurity", "ShieldCheck", ["Network Security", "Ethical Hacking", "Cloud Security"]),
            ("Cloud Computing", "Cloud", ["AWS Architecture", "Kubernetes & Docker", "DevOps CI/CD"]),
            ("Business Management", "Briefcase", ["Product Strategy", "Agile Leadership", "Operations"]),
            ("Human Resources", "Users", ["Talent Acquisition", "People Analytics", "HR Compliance"]),
            ("Digital Marketing", "Megaphone", ["SEO & Content", "Performance Ads", "Growth Analytics"]),
            ("UI/UX Design", "Palette", ["Figma Systems", "User Research", "Interaction Design"]),
            ("Finance and Accounting", "Landmark", ["Financial Modeling", "Corporate Accounting", "FP&A"]),
            ("Microsoft Excel", "Table", ["Formulas & PivotTables", "VBA Macros", "Financial Dashboards"]),
            ("Personal Development", "Sparkles", ["Executive Communication", "Time Management", "Career Growth"]),
        ]

        cat_map = {}
        for idx, (name, icon, subs) in enumerate(categories_spec):
            parent, _ = Category.objects.get_or_create(
                slug=slugify(name),
                defaults={
                    "name": name,
                    "icon": icon,
                    "description": f"Enterprise-grade {name} courses and career certifications.",
                    "display_order": idx + 1,
                    "is_featured": True,
                },
            )
            cat_map[name] = parent
            for s_idx, sub_name in enumerate(subs):
                Category.objects.get_or_create(
                    slug=slugify(sub_name),
                    defaults={
                        "name": sub_name,
                        "icon": icon,
                        "parent": parent,
                        "display_order": s_idx + 1,
                        "is_featured": False,
                    },
                )

        # 4. Users: 1 Super Admin + 26 Learners
        admin_user, created = User.objects.get_or_create(
            email="admin@vertexlearn.demo",
            defaults={
                "username": "superadmin",
                "first_name": "Elena",
                "last_name": "Vance",
                "role": User.ROLE_SUPER_ADMIN,
                "organization": "VertexLearn Global",
                "job_title": "VP of Learning Operations",
                "headline": "Platform Super Administrator",
                "is_staff": True,
                "is_superuser": True,
                "is_email_verified": True,
            },
        )
        if created:
            admin_user.set_password("Admin@1234")
            admin_user.save()

        primary_learner, created = User.objects.get_or_create(
            email="learner@vertexlearn.demo",
            defaults={
                "username": "demolearner",
                "first_name": "Alex",
                "last_name": "Rivera",
                "role": User.ROLE_LEARNER,
                "organization": "Northstar Solutions",
                "job_title": "Software Engineer",
                "headline": "Full-Stack & AI Upskilling Track",
                "location": "Austin, TX",
                "is_email_verified": True,
            },
        )
        if created:
            primary_learner.set_password("Learner@1234")
            primary_learner.save()

        demo_learner_names = [
            ("Priya", "Nair", "FinTech Corp", "Data Analyst"),
            ("Liam", "O'Connor", "CloudPeak", "DevOps Engineer"),
            ("Sofia", "Martinez", "DesignStudio", "Product Designer"),
            ("Noah", "Kim", "QuantumSoft", "ML Engineer"),
            ("Hannah", "Chen", "GlobalRetail", "Marketing Lead"),
            ("Daniel", "Brooks", "AegisSec", "Security Analyst"),
            ("Maya", "Patel", "BioHealth", "HR Specialist"),
            ("Ethan", "Wright", "CapitalEdge", "Financial Analyst"),
            ("Chloe", "Dubois", "CreativeHub", "UX Researcher"),
            ("Lucas", "Silva", "TechForge", "Backend Developer"),
            ("Zara", "Ahmed", "NexaCloud", "Cloud Architect"),
            ("Owen", "Taylor", "InsightBI", "BI Developer"),
            ("Aria", "Johnson", "PeopleFirst", "HR Manager"),
            ("Mateo", "Gomez", "GrowthLab", "Growth Marketer"),
            ("Nadia", "Kowalski", "BuildRight", "Project Manager"),
            ("Caleb", "Foster", "CyberGuard", "SOC Analyst"),
            ("Isla", "Campbell", "DataStream", "Python Developer"),
            ("Julian", "Park", "SpringWorks", "Java Engineer"),
            ("Ruby", "Bennett", "Stratagem", "Operations Lead"),
            ("Leo", "Rossi", "PixelCraft", "UI Designer"),
            ("Amara", "Okafor", "LedgerPro", "Accountant"),
            ("Theo", "Lindqvist", "NordicTech", "Frontend Engineer"),
            ("Clara", "Schmidt", "AutoScale", "Platform Engineer"),
            ("Victor", "Hsu", "DeepMinded", "AI Researcher"),
            ("Grace", "Miller", "ElevatED", "L&D Coordinator"),
        ]

        learners = [primary_learner]
        for idx, (fn, ln, org, jt) in enumerate(demo_learner_names):
            email = f"{fn.lower()}.{ln.lower().replace(chr(39), '')}@demo.vertexlearn.com"
            u, c = User.objects.get_or_create(
                email=email,
                defaults={
                    "username": f"{fn.lower()}{idx+1}",
                    "first_name": fn,
                    "last_name": ln,
                    "role": User.ROLE_LEARNER,
                    "organization": org,
                    "job_title": jt,
                    "is_email_verified": True,
                    "last_active_at": timezone.now() - timedelta(days=random.randint(0, 14)),
                },
            )
            if c:
                u.set_password("Learner@1234")
                u.save()
            learners.append(u)

        # 5. Courses (44 courses: 40 published + 3 draft + 1 archived)
        courses_data = [
            # 15 named courses + 29 additional realistic courses
            ("Complete Python Programming Bootcamp", "Python Programming", "All Levels", 59.99, 149.99, True, True, True, "published", ["Python", "OOP", "Automation"]),
            ("Full Stack Web Development", "Web Development", "Beginner", 69.99, 179.99, True, True, True, "published", ["React", "Django", "APIs"]),
            ("Artificial Intelligence Fundamentals", "Artificial Intelligence", "Beginner", 54.99, 139.99, True, True, True, "published", ["LLMs", "AI Agents", "Prompting"]),
            ("Machine Learning Masterclass", "Machine Learning", "Intermediate", 74.99, 189.99, True, True, True, "published", ["Scikit-Learn", "XGBoost", "ML"]),
            ("React and TypeScript Development", "Web Development", "Intermediate", 64.99, 149.99, True, True, False, "published", ["React", "TypeScript", "Vite"]),
            ("Django REST Framework", "Web Development", "Intermediate", 59.99, 139.99, True, False, True, "published", ["Django", "DRF", "PostgreSQL"]),
            ("AWS Cloud Practitioner", "Cloud Computing", "Beginner", 49.99, 129.99, True, True, True, "published", ["AWS", "IAM", "Cloud"]),
            ("Data Analytics with Power BI", "Data Science", "Beginner", 44.99, 119.99, True, True, False, "published", ["Power BI", "DAX", "BI"]),
            ("Microsoft Excel Masterclass", "Microsoft Excel", "All Levels", 39.99, 99.99, False, True, False, "published", ["Excel", "PivotTables", "XLOOKUP"]),
            ("Human Resource Management", "Human Resources", "Beginner", 44.99, 119.99, False, False, True, "published", ["HR", "Talent", "Compliance"]),
            ("Digital Marketing Masterclass", "Digital Marketing", "All Levels", 49.99, 129.99, True, True, False, "published", ["SEO", "Google Ads", "Analytics"]),
            ("UI/UX Design with Figma", "UI/UX Design", "Beginner", 54.99, 139.99, True, True, True, "published", ["Figma", "Design Systems", "Prototyping"]),
            ("Cybersecurity Fundamentals", "Cybersecurity", "Beginner", 59.99, 149.99, True, True, True, "published", ["Security", "IAM", "Zero Trust"]),
            ("SQL and PostgreSQL", "Data Science", "Beginner", 44.99, 119.99, False, True, False, "published", ["SQL", "PostgreSQL", "Indexing"]),
            ("Java Programming Masterclass", "Java Programming", "All Levels", 64.99, 159.99, False, True, False, "published", ["Java", "Spring", "OOP"]),
            # Additional 25 published courses across all 15 categories
            ("Enterprise Generative AI Engineering", "Artificial Intelligence", "Advanced", 79.99, 199.99, True, False, True, "published", ["RAG", "Embeddings", "Agents"]),
            ("Deep Learning & Neural Networks", "Machine Learning", "Advanced", 74.99, 179.99, False, False, True, "published", ["PyTorch", "Transformers", "CNN"]),
            ("Python for Data Automation & ETL", "Python Programming", "Intermediate", 49.99, 119.99, False, False, False, "published", ["Pandas", "ETL", "Airflow"]),
            ("Spring Boot Microservices Architecture", "Java Programming", "Advanced", 69.99, 169.99, False, True, False, "published", ["Spring Boot", "Microservices", "REST"]),
            ("Docker & Kubernetes Production Guide", "Cloud Computing", "Intermediate", 64.99, 149.99, True, True, True, "published", ["Docker", "Kubernetes", "DevOps"]),
            ("Ethical Hacking & Penetration Testing", "Cybersecurity", "Intermediate", 69.99, 169.99, False, True, True, "published", ["Pentesting", "OWASP", "AppSec"]),
            ("Strategic Business Leadership", "Business Management", "Intermediate", 54.99, 129.99, True, False, False, "published", ["Strategy", "OKRs", "Leadership"]),
            ("Agile & Scrum Product Management", "Business Management", "Beginner", 44.99, 109.99, False, True, False, "published", ["Agile", "Scrum", "Roadmaps"]),
            ("People Analytics & Workforce Planning", "Human Resources", "Intermediate", 49.99, 119.99, False, False, False, "published", ["HR Metrics", "Retention", "Excel"]),
            ("Technical SEO & Content Strategy", "Digital Marketing", "Intermediate", 44.99, 109.99, False, False, True, "published", ["SEO", "Core Web Vitals", "Content"]),
            ("Design Systems & Component Libraries", "UI/UX Design", "Intermediate", 59.99, 139.99, False, False, True, "published", ["Tokens", "Accessibility", "Figma"]),
            ("Financial Modeling & Valuation", "Finance and Accounting", "Intermediate", 64.99, 159.99, True, True, False, "published", ["DCF", "Excel", "Valuation"]),
            ("Corporate Accounting Essentials", "Finance and Accounting", "Beginner", 39.99, 99.99, False, False, False, "published", ["GAAP", "Statements", "Auditing"]),
            ("Excel VBA & Financial Dashboards", "Microsoft Excel", "Advanced", 54.99, 129.99, False, False, False, "published", ["VBA", "Macros", "Power Query"]),
            ("Executive Communication & Influence", "Personal Development", "All Levels", 39.99, 99.99, False, True, False, "published", ["Presentations", "Storytelling", "Leadership"]),
            ("Productivity & Deep Work Systems", "Personal Development", "Beginner", 0.00, 49.99, False, False, True, "published", ["Focus", "Habits", "Time Management"]),
            ("Intro to Web Accessibility (WCAG 2.2)", "Web Development", "Beginner", 0.00, 59.99, False, False, False, "published", ["A11y", "ARIA", "HTML"]),
            ("Prompt Engineering for Enterprise Teams", "Artificial Intelligence", "Beginner", 0.00, 69.99, True, False, True, "published", ["Prompts", "Evaluation", "AI"]),
            ("Statistics & Probability for Data Science", "Data Science", "Beginner", 44.99, 119.99, False, False, False, "published", ["Statistics", "Hypothesis Testing", "Python"]),
            ("MLOps: Deploying Models to Production", "Machine Learning", "Advanced", 79.99, 189.99, False, False, False, "published", ["MLOps", "Monitoring", "CI/CD"]),
            ("Terraform & Infrastructure as Code", "Cloud Computing", "Intermediate", 59.99, 149.99, False, True, False, "published", ["Terraform", "AWS", "IaC"]),
            ("Cloud Security & Zero Trust Architecture", "Cybersecurity", "Advanced", 74.99, 179.99, False, False, False, "published", ["Zero Trust", "IAM", "Compliance"]),
            ("Performance Marketing & Attribution", "Digital Marketing", "Intermediate", 49.99, 119.99, False, False, False, "published", ["Paid Ads", "ROAS", "Funnel"]),
            ("User Research & Usability Testing", "UI/UX Design", "Beginner", 44.99, 109.99, False, False, False, "published", ["Interviews", "Testing", "UX"]),
            ("FP&A & Enterprise Budgeting", "Finance and Accounting", "Intermediate", 54.99, 139.99, False, False, False, "published", ["Budgeting", "Forecasting", "KPIs"]),
            # 3 Draft + 1 Archived for Admin Management Demo
            ("Quantum Computing Primer (Draft)", "Artificial Intelligence", "Advanced", 69.99, 149.99, False, False, False, "draft", ["Qubits", "Algorithms"]),
            ("Rust Systems Programming (Draft)", "Web Development", "Advanced", 64.99, 149.99, False, False, False, "draft", ["Rust", "Memory Safety"]),
            ("Corporate Sustainability Reporting (Draft)", "Business Management", "Intermediate", 49.99, 119.99, False, False, False, "draft", ["ESG", "Reporting"]),
            ("Legacy SOAP Web Services (Archived)", "Java Programming", "Intermediate", 29.99, 79.99, False, False, False, "archived", ["XML", "SOAP"]),
        ]

        video_pool = [
            "/media/videos/intro-engineering.webm",
            "/media/videos/ai-data-science.webm",
            "/media/videos/cloud-security.webm",
            "/media/videos/business-design.webm",
        ]

        resource_dir = Path(settings.MEDIA_ROOT) / "resources"
        resource_dir.mkdir(parents=True, exist_ok=True)
        default_pdf_path = resource_dir / "enterprise-study-guide.pdf"
        if not default_pdf_path.exists():
            default_pdf_path.write_bytes(
                generate_course_resource_pdf(
                    "Enterprise Study Guide & Cheat Sheet",
                    "VertexLearn Master Curriculum",
                    "VertexLearn",
                    "Comprehensive quick-reference checklist, architectural patterns, and assessment preparation notes.",
                )
            )

        created_courses = []
        for idx, (title, cat_name, level, price, orig_price, featured, bestseller, trending, status_val, skills) in enumerate(courses_data):
            slug = slugify(title)
            category = cat_map[cat_name]
            thumb_url = _generate_svg_thumbnail(slug, title, cat_name, level)
            vid_url = video_pool[idx % len(video_pool)]
            is_free = price == 0

            course, c_created = Course.objects.get_or_create(
                slug=slug,
                defaults={
                    "title": title,
                    "subtitle": f"Master practical {cat_name.lower()} workflows with hands-on labs, assessments, and verifiable certification.",
                    "description": (
                        f"{title} is an enterprise-curated learning program designed by VertexLearn specialists. "
                        f"You will progress from foundational concepts to production-ready execution through structured video modules, "
                        f"downloadable PDF guides, interactive quizzes, and practical assignments."
                    ),
                    "category": category,
                    "provider_name": "VertexLearn Academy",
                    "thumbnail_url": thumb_url,
                    "preview_video_url": vid_url,
                    "level": level,
                    "language": "English" if idx % 7 != 0 else "Spanish",
                    "price": Decimal(str(price)),
                    "original_price": Decimal(str(orig_price)),
                    "is_free": is_free,
                    "status": status_val,
                    "is_featured": featured,
                    "is_bestseller": bestseller,
                    "is_trending": trending,
                    "learning_objectives": [
                        f"Build real-world proficiency in {skills[0]} and {skills[1] if len(skills) > 1 else cat_name}.",
                        "Apply industry-standard enterprise architecture and best practices.",
                        "Complete hands-on assessments and earn a verified completion credential.",
                        "Download structured reference guides for ongoing workplace application.",
                    ],
                    "requirements": [
                        "Basic computer literacy and internet access.",
                        "No prior enterprise certifications required; foundational setup is covered in Module 1.",
                    ],
                    "target_audience": [
                        f"Professionals looking to advance in {cat_name}.",
                        "Enterprise teams standardizing technical and operational workflows.",
                        "Career switchers seeking structured, assessment-backed credentials.",
                    ],
                    "skills": skills,
                    "duration_minutes": 180 + (idx % 9) * 65,
                    "rating_avg": Decimal(str(round(4.3 + (idx % 7) * 0.1, 2))),
                    "review_count": 12 + (idx % 15) * 4,
                    "enrollment_count": 45 + (idx % 20) * 18,
                },
            )
            created_courses.append(course)

            if c_created:
                # Create Quiz & Assignment for every course
                quiz = Quiz.objects.create(
                    course=course,
                    title=f"{title[:40]} — Knowledge Assessment",
                    description="Validate your understanding of core concepts covered in this course.",
                    quiz_type="quiz",
                    time_limit_minutes=15,
                    passing_score_pct=70,
                    max_attempts=5,
                )
                q1 = Question.objects.create(
                    quiz=quiz,
                    question_text=f"Which practice is most critical when applying {skills[0]} in an enterprise environment?",
                    question_type="mcq",
                    marks=2,
                    explanation=f"Standardized architecture, automated verification, and documentation ensure scalable {skills[0]} adoption.",
                    order=1,
                )
                QuestionOption.objects.create(question=q1, option_text="Ad-hoc changes without testing or documentation", is_correct=False)
                QuestionOption.objects.create(question=q1, option_text="Structured workflows, validation checkpoints, and clear documentation", is_correct=True)
                QuestionOption.objects.create(question=q1, option_text="Skipping security and quality reviews", is_correct=False)
                QuestionOption.objects.create(question=q1, option_text="Hardcoding environment secrets", is_correct=False)

                q2 = Question.objects.create(
                    quiz=quiz,
                    question_text=f"True or False: Mastering {cat_name} fundamentals improves cross-team delivery reliability.",
                    question_type="true_false",
                    marks=1,
                    explanation="Shared foundational standards reduce handoff errors and accelerate team delivery.",
                    order=2,
                )
                QuestionOption.objects.create(question=q2, option_text="True", is_correct=True)
                QuestionOption.objects.create(question=q2, option_text="False", is_correct=False)

                q3 = Question.objects.create(
                    quiz=quiz,
                    question_text=f"What is the recommended first step before scaling a {cat_name} solution?",
                    question_type="mcq",
                    marks=2,
                    explanation="Establishing clear measurable objectives and baseline metrics prevents scope drift.",
                    order=3,
                )
                QuestionOption.objects.create(question=q3, option_text="Define measurable objectives and validate baseline requirements", is_correct=True)
                QuestionOption.objects.create(question=q3, option_text="Skip prototyping and deploy immediately", is_correct=False)
                QuestionOption.objects.create(question=q3, option_text="Ignore stakeholder feedback", is_correct=False)

                # Practice Test
                pt = Quiz.objects.create(
                    course=course,
                    title=f"{title[:35]} — Practice Check",
                    description="Ungraded warm-up practice test with instant feedback.",
                    quiz_type="practice_test",
                    time_limit_minutes=10,
                    passing_score_pct=60,
                    max_attempts=10,
                )
                pq1 = Question.objects.create(
                    quiz=pt,
                    question_text=f"Practice check: Which skill is emphasized in {title}?",
                    question_type="mcq",
                    marks=1,
                    explanation=f"{skills[0]} is a primary pillar of this curriculum.",
                    order=1,
                )
                QuestionOption.objects.create(question=pq1, option_text=skills[0], is_correct=True)
                QuestionOption.objects.create(question=pq1, option_text="Unrelated legacy tooling", is_correct=False)

                assignment = Assignment.objects.create(
                    course=course,
                    title=f"Applied Capstone Brief: {skills[0]}",
                    instructions=(
                        f"Prepare a concise implementation summary explaining how you would apply {skills[0]} "
                        f"from '{title}' to solve a real workplace challenge. Include architecture choices, risks, and success metrics."
                    ),
                    max_marks=100,
                    passing_marks=60,
                )

                # Create 3 Sections with realistic lessons
                sec1 = CourseSection.objects.create(course=course, title="Section 1: Foundations & Setup", order=1)
                Lesson.objects.create(
                    section=sec1,
                    title=f"Welcome & {title} Overview",
                    lesson_type="video",
                    order=1,
                    video_url=vid_url,
                    duration_minutes=6,
                    duration_seconds=12,
                    is_free_preview=True,
                )
                Lesson.objects.create(
                    section=sec1,
                    title=f"Core Concepts in {cat_name}",
                    lesson_type="video",
                    order=2,
                    video_url=video_pool[(idx + 1) % len(video_pool)],
                    duration_minutes=12,
                    duration_seconds=12,
                    is_free_preview=True,
                )
                Lesson.objects.create(
                    section=sec1,
                    title="Architecture & Best Practices Reference",
                    lesson_type="text",
                    order=3,
                    text_content=(
                        f"<h3>{title} — Key Reference Notes</h3>"
                        f"<p>Welcome to the written study module for <strong>{title}</strong>. "
                        f"Focus on mastering <em>{', '.join(skills)}</em> through deliberate practice.</p>"
                        f"<ul><li>Review the downloadable PDF cheat sheet in the Resources tab.</li>"
                        f"<li>Bookmark lessons you want to revisit prior to the final assessment.</li>"
                        f"<li>Use timestamped notes while watching video walkthroughs.</li></ul>"
                    ),
                    duration_minutes=8,
                    duration_seconds=480,
                    is_free_preview=False,
                )

                sec2 = CourseSection.objects.create(course=course, title="Section 2: Applied Implementation", order=2)
                Lesson.objects.create(
                    section=sec2,
                    title=f"Hands-On {skills[0]} Workshop",
                    lesson_type="video",
                    order=1,
                    video_url=video_pool[(idx + 2) % len(video_pool)],
                    duration_minutes=18,
                    duration_seconds=12,
                    is_free_preview=False,
                )
                Lesson.objects.create(
                    section=sec2,
                    title="Production Patterns & Troubleshooting",
                    lesson_type="video",
                    order=2,
                    video_url=video_pool[(idx + 3) % len(video_pool)],
                    duration_minutes=15,
                    duration_seconds=12,
                    is_free_preview=False,
                )

                sec3 = CourseSection.objects.create(course=course, title="Section 3: Assessment & Capstone", order=3)
                Lesson.objects.create(
                    section=sec3,
                    title=quiz.title,
                    lesson_type="quiz",
                    order=1,
                    duration_minutes=15,
                    duration_seconds=900,
                    quiz=quiz,
                )
                Lesson.objects.create(
                    section=sec3,
                    title=assignment.title,
                    lesson_type="assignment",
                    order=2,
                    duration_minutes=20,
                    duration_seconds=1200,
                    assignment=assignment,
                )

                # Resources & Announcement
                res_slug = f"{slug[:40]}-guide.pdf"
                res_path = resource_dir / res_slug
                if not res_path.exists():
                    res_path.write_bytes(
                        generate_course_resource_pdf(
                            f"{title[:45]} Study Guide",
                            title,
                            "VertexLearn",
                            f"Structured summary for {title}, covering {', '.join(skills)} and exam preparation.",
                        )
                    )
                CourseResource.objects.create(
                    course=course,
                    title=f"{title[:40]} — Study Guide PDF",
                    file_url=f"/media/resources/{res_slug}",
                    file_type="PDF",
                    file_size_label="14 KB",
                )
                CourseAnnouncement.objects.create(
                    course=course,
                    title="Welcome to the 2026 Curriculum Edition",
                    content=f"All modules, downloadable study guides, and assessments for {title} are updated and ready.",
                )

                course.recalculate_duration()

        published_courses = [c for c in created_courses if c.status == "published"]

        # 6. Career Paths
        paths_spec = [
            ("Full-Stack Cloud Engineer", "Become a production web & cloud architect from frontend to Kubernetes.", "Full-Stack Cloud Engineer", 48, "#6D28D9", [0, 1, 4, 5, 6]),
            ("Applied AI & Data Specialist", "Master Python, SQL, Machine Learning, and Generative AI systems.", "AI / ML Engineer", 56, "#4F46E5", [2, 3, 7, 13, 15]),
            ("Enterprise Business & Design Leader", "Combine UX design systems, analytics, finance, and agile strategy.", "Product & Business Lead", 36, "#7C3AED", [8, 9, 10, 11, 21]),
        ]
        for title, sub, role_lbl, hrs, col, idxs in paths_spec:
            cp, created = CareerPath.objects.get_or_create(
                slug=slugify(title),
                defaults={
                    "title": title,
                    "subtitle": sub,
                    "description": sub,
                    "target_role": role_lbl,
                    "estimated_hours": hrs,
                    "badge_color": col,
                },
            )
            if created:
                for i in idxs:
                    if i < len(created_courses):
                        cp.courses.add(created_courses[i])

        # 7. Coupons
        coupons_spec = [
            ("WELCOME20", "percentage", Decimal("20.00"), Decimal("0.00"), 1000, True),
            ("PRO50", "percentage", Decimal("50.00"), Decimal("30.00"), 500, True),
            ("ENTERPRISE30", "fixed", Decimal("30.00"), Decimal("45.00"), 300, True),
            ("PYTHON100", "percentage", Decimal("25.00"), Decimal("0.00"), 250, True),
            ("FREEDEMO", "percentage", Decimal("100.00"), Decimal("0.00"), 999, True),
        ]
        coupon_objs = []
        for code, dtype, val, min_amt, max_u, active in coupons_spec:
            cp, _ = Coupon.objects.get_or_create(
                code=code,
                defaults={
                    "discount_type": dtype,
                    "discount_value": val,
                    "min_order_amount": min_amt,
                    "max_uses": max_u,
                    "valid_until": timezone.now() + timedelta(days=365),
                    "is_active": active,
                },
            )
            coupon_objs.append(cp)

        # 8. Seed 55+ Enrollments, 32+ Orders, Payments, Reviews, Certificates, Activity Logs
        if Order.objects.count() < 30:
            now = timezone.now()
            # Ensure primary_learner has 4 active/completed courses for rich demo immediately!
            starter_indices = [0, 1, 2, 11]
            for s_idx, c_idx in enumerate(starter_indices):
                course = published_courses[c_idx]
                order_num = f"ORD-2026-10{s_idx+1:02d}"
                order, _ = Order.objects.get_or_create(
                    order_number=order_num,
                    defaults={
                        "user": primary_learner,
                        "subtotal": course.price,
                        "discount_amount": Decimal("0.00"),
                        "total_amount": course.price,
                        "status": "completed",
                        "billing_name": primary_learner.full_name,
                        "billing_email": primary_learner.email,
                        "billing_country": "United States",
                        "billing_organization": primary_learner.organization,
                    },
                )
                Order.objects.filter(pk=order.pk).update(created_at=now - timedelta(days=12 - s_idx * 2))
                OrderItem.objects.get_or_create(
                    order=order,
                    course=course,
                    defaults={"course_title": course.title, "price_paid": course.price, "original_price": course.original_price},
                )
                Payment.objects.get_or_create(
                    order=order,
                    defaults={
                        "gateway": "SIMULATED_GATEWAY",
                        "payment_method": ["card", "upi", "netbanking"][s_idx % 3],
                        "transaction_ref": f"SIM-TXN-DEMO{s_idx+1:04d}",
                        "amount": course.price,
                        "status": "success",
                        "is_simulated": True,
                    },
                )
                is_comp = s_idx == 0
                enr, _ = Enrollment.objects.get_or_create(
                    user=primary_learner,
                    course=course,
                    defaults={
                        "status": "completed" if is_comp else "active",
                        "progress_pct": 100.0 if is_comp else (42.0 if s_idx == 1 else 15.0),
                        "last_accessed_at": now - timedelta(hours=s_idx * 8 + 2),
                        "completed_at": now - timedelta(days=2) if is_comp else None,
                    },
                )
                lessons = list(Lesson.objects.filter(section__course=course).order_by("section__order", "order"))
                if lessons:
                    enr.last_lesson = lessons[0]
                    enr.save(update_fields=["last_lesson"])
                    if is_comp:
                        for lsn in lessons:
                            LessonProgress.objects.get_or_create(
                                enrollment=enr,
                                lesson=lsn,
                                defaults={"is_completed": True, "watched_seconds": 12, "completed_at": now - timedelta(days=2)},
                            )
                        qz = course.quizzes.filter(quiz_type="quiz").first()
                        if qz:
                            QuizAttempt.objects.get_or_create(
                                quiz=qz,
                                user=primary_learner,
                                defaults={"score": 5, "total_marks": 5, "percentage": 100.0, "passed": True, "time_taken_seconds": 145},
                            )
                        Certificate.objects.get_or_create(
                            user=primary_learner,
                            course=course,
                            defaults={
                                "certificate_id": "CERT-VL-2026-DEMO0001",
                                "learner_name": primary_learner.full_name,
                                "course_title": course.title,
                            },
                        )
                    else:
                        LessonProgress.objects.get_or_create(
                            enrollment=enr,
                            lesson=lessons[0],
                            defaults={"is_completed": True, "watched_seconds": 12, "completed_at": now - timedelta(days=1)},
                        )
                        CourseNote.objects.get_or_create(
                            user=primary_learner,
                            course=course,
                            lesson=lessons[0],
                            defaults={"content": "Key architectural takeaway from Module 1 — review before quiz.", "timestamp_seconds": 6},
                        )
                        LessonBookmark.objects.get_or_create(user=primary_learner, course=course, lesson=lessons[0])

            # Wishlist item for primary learner
            WishlistItem.objects.get_or_create(user=primary_learner, course=published_courses[4])
            WishlistItem.objects.get_or_create(user=primary_learner, course=published_courses[6])

            # Additional 30+ orders & 55+ enrollments across other 25 learners
            order_counter = 110
            for idx, lrn in enumerate(learners[1:]):
                for offset in range(2 if idx % 3 != 0 else 3):
                    course = published_courses[(idx * 3 + offset * 5) % len(published_courses)]
                    enr, created = Enrollment.objects.get_or_create(
                        user=lrn,
                        course=course,
                        defaults={
                            "status": "completed" if (idx + offset) % 4 == 0 else "active",
                            "progress_pct": 100.0 if (idx + offset) % 4 == 0 else float(20 + ((idx * 17 + offset * 13) % 70)),
                            "last_accessed_at": now - timedelta(days=(idx + offset) % 10),
                            "completed_at": now - timedelta(days=(idx % 7) + 1) if (idx + offset) % 4 == 0 else None,
                        },
                    )
                    if created and offset < 2:
                        order_counter += 1
                        days_ago = (idx + offset * 2) % 28
                        cp = coupon_objs[0] if idx % 4 == 0 else None
                        disc = (course.price * Decimal("0.20")).quantize(Decimal("0.01")) if cp else Decimal("0.00")
                        tot = max(Decimal("0.00"), course.price - disc)
                        o = Order.objects.create(
                            order_number=f"ORD-2026-{order_counter}",
                            user=lrn,
                            coupon=cp,
                            subtotal=course.price,
                            discount_amount=disc,
                            total_amount=tot,
                            status="completed",
                            billing_name=lrn.full_name,
                            billing_email=lrn.email,
                            billing_country="United States",
                            billing_organization=lrn.organization,
                        )
                        Order.objects.filter(pk=o.pk).update(created_at=now - timedelta(days=days_ago))
                        OrderItem.objects.create(
                            order=o,
                            course=course,
                            course_title=course.title,
                            price_paid=tot,
                            original_price=course.original_price,
                        )
                        Payment.objects.create(
                            order=o,
                            gateway="SIMULATED_GATEWAY",
                            payment_method=["card", "upi", "netbanking"][idx % 3],
                            transaction_ref=f"SIM-TXN-{uuid.uuid4().hex[:8].upper()}",
                            amount=tot,
                            status="success",
                            is_simulated=True,
                        )
                        if cp:
                            cp.used_count += 1
                            cp.save(update_fields=["used_count"])

                    if enr.status == "completed":
                        Certificate.objects.get_or_create(
                            user=lrn,
                            course=course,
                            defaults={
                                "certificate_id": f"CERT-VL-2026-{uuid.uuid4().hex[:8].upper()}",
                                "learner_name": lrn.full_name,
                                "course_title": course.title,
                            },
                        )

                    # Demo Review
                    if idx < 15 and offset == 0:
                        CourseReview.objects.get_or_create(
                            course=course,
                            user=lrn,
                            defaults={
                                "rating": 5 if idx % 3 != 0 else 4,
                                "title": "Well-structured enterprise curriculum (Demo Review)",
                                "comment": f"Demonstration feedback: {course.title} provides clear explanations, helpful resources, and practical quizzes.",
                                "is_visible": True,
                                "is_demo": True,
                            },
                        )

                    # Learning Activity across last 14 days
                    act = LearningActivity.objects.create(
                        user=lrn,
                        course=course,
                        activity_type="lesson_complete" if enr.status == "completed" else "lesson_view",
                        duration_seconds=900 + (idx % 5) * 300,
                    )
                    LearningActivity.objects.filter(pk=act.pk).update(created_at=now - timedelta(days=(idx + offset) % 12))

            # Add 7-day learning activity for primary learner so Learner Dashboard chart looks great immediately
            for d_off in range(7):
                act = LearningActivity.objects.create(
                    user=primary_learner,
                    course=published_courses[d_off % 3],
                    activity_type="lesson_view",
                    duration_seconds=(25 + (d_off * 12) % 45) * 60,
                )
                LearningActivity.objects.filter(pk=act.pk).update(created_at=now - timedelta(days=d_off))

            # Pending refund request demo
            sample_order = Order.objects.filter(status="completed").exclude(user=primary_learner).first()
            if sample_order:
                RefundRequest.objects.get_or_create(
                    order=sample_order,
                    user=sample_order.user,
                    defaults={
                        "reason": "Demo refund request: Accidentally enrolled in duplicate track.",
                        "amount": sample_order.total_amount,
                        "status": "pending",
                    },
                )

            # Support Tickets demo
            t1, t1_created = SupportTicket.objects.get_or_create(
                ticket_number="TKT-1001",
                defaults={
                    "user": primary_learner,
                    "subject": "Question about Certificate Verification ID",
                    "category": "Certificates",
                    "priority": "medium",
                    "status": "resolved",
                },
            )
            if t1_created:
                SupportMessage.objects.create(ticket=t1, sender=primary_learner, message="Where can employers verify my completion certificate?", is_admin_reply=False)
                SupportMessage.objects.create(ticket=t1, sender=admin_user, message="Share your Certificate ID or use the public Certificate Verification page in the footer.", is_admin_reply=True)

            t2, t2_created = SupportTicket.objects.get_or_create(
                ticket_number="TKT-1002",
                defaults={
                    "user": learners[2],
                    "subject": "Need clarification on Assignment 1 rubric",
                    "category": "Assessments",
                    "priority": "high",
                    "status": "open",
                },
            )
            if t2_created:
                SupportMessage.objects.create(ticket=t2, sender=learners[2], message="Could you confirm whether PDF attachments are optional for the capstone brief?", is_admin_reply=False)

            # Media Library records
            media_entries = [
                ("Engineering Module Walkthrough", "/media/videos/intro-engineering.webm", "video", "video/webm", 351400, 12),
                ("AI & Data Science Lesson", "/media/videos/ai-data-science.webm", "video", "video/webm", 350830, 12),
                ("Cloud & Security Briefing", "/media/videos/cloud-security.webm", "video", "video/webm", 347630, 12),
                ("Business & Design Strategy", "/media/videos/business-design.webm", "video", "video/webm", 354049, 12),
                ("Enterprise Study Guide PDF", "/media/resources/enterprise-study-guide.pdf", "pdf", "application/pdf", 14200, 0),
            ]
            for m_title, m_url, m_type, m_mime, m_size, m_dur in media_entries:
                MediaAsset.objects.get_or_create(
                    file_url=m_url,
                    defaults={
                        "title": m_title,
                        "file_type": m_type,
                        "mime_type": m_mime,
                        "file_size": m_size,
                        "duration_seconds": m_dur,
                        "uploaded_by": admin_user,
                    },
                )

            # Audit Logs
            AuditLog.objects.get_or_create(
                action="PLATFORM_SEEDED",
                entity_type="System",
                entity_label="VertexLearn Prototype Dataset",
                defaults={"user": admin_user, "details": {"courses": len(created_courses), "learners": len(learners)}},
            )
            AuditLog.objects.get_or_create(
                action="COURSE_PUBLISHED",
                entity_type="Course",
                entity_label=published_courses[0].title,
                defaults={"user": admin_user},
            )

            # Notifications for primary learner
            Notification.objects.get_or_create(
                user=primary_learner,
                title="Certificate Ready: Complete Python Programming Bootcamp",
                defaults={
                    "message": "Your certificate CERT-VL-2026-DEMO0001 is available for PDF download.",
                    "category": "certificate",
                    "link": "/learner/certificates",
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete! Courses: {Course.objects.count()} "
                f"(Published: {Course.objects.filter(status='published').count()}), "
                f"Categories: {Category.objects.count()}, "
                f"Learners: {User.objects.filter(role='LEARNER').count()}, "
                f"Enrollments: {Enrollment.objects.count()}, "
                f"Orders: {Order.objects.count()}"
            )
        )
