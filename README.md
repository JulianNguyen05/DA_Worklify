<div align="center">

# Worklify

**A recruitment platform that tells candidates how well they fit a job, and tells employers who to look at first.**

[![CI](https://github.com/JulianNguyen05/DA_Worklify/actions/workflows/ci.yml/badge.svg)](https://github.com/JulianNguyen05/DA_Worklify/actions/workflows/ci.yml)
![Java](https://img.shields.io/badge/Java-21-007396?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.5-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.11-009688?logo=fastapi&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

[Quick start](#quick-start) · [Features](#features) · [AI](#ai) · [Architecture](#architecture) · [Demo video](https://youtu.be/B_SttBJRtP0) · [Summary / Tóm tắt (EN + VI)](SUMMARY.md)

<img src="demo_images/home_page.png" alt="Worklify home page" width="88%"/>

</div>

Worklify is a course project covering the whole hiring process for three roles: **candidates**, **employers** and **administrators**. Candidates build a CV, see their match score and apply. Employers post jobs, rank applicants with AI and schedule interviews. Administrators moderate companies and jobs and follow the numbers.

All AI models run on your own machine. No CV or job description is sent to an outside AI service.

## Screenshots

The data below comes from the demo script, so you can reproduce every screen yourself.

### Candidate

| Jobs sorted by match score | Why a job got its score |
|---|---|
| <img src="demo_images/jobs_by_match.png" alt="Job list sorted by match score with the job open beside it"/> | <img src="demo_images/ai_match_score.png" alt="AI match score on a job page"/> |
| **CV builder** | **Saved CVs** |
| <img src="demo_images/cv_builder_page.png" alt="CV builder"/> | <img src="demo_images/cv_manager_page.png" alt="Saved CVs with previews"/> |
| **Chatbot searching live jobs** | **Applications and interview invitations** |
| <img src="demo_images/chatbot.png" alt="Worklify Assistant chatbot"/> | <img src="demo_images/my_applications_page.png" alt="Application history"/> |

<details>
<summary>More candidate screens</summary>

| Dashboard | Profile |
|---|---|
| <img src="demo_images/candidate_dashboard.png" alt="Candidate dashboard"/> | <img src="demo_images/candidate_profile_page.png" alt="Candidate profile"/> |
| **Calendar** | **CV templates** |
| <img src="demo_images/candidate_calendar.png" alt="Candidate calendar"/> | <img src="demo_images/candidate_cv_template.png" alt="CV templates"/> |
| **Skill map** | |
| <img src="demo_images/skill_map_page.png" alt="Skill map"/> | |

</details>

### Employer

| Applicants ranked by AI | Applicants on a drag-and-drop board |
|---|---|
| <img src="demo_images/application_list_page.png" alt="Applicants ranked by AI"/> | <img src="demo_images/application_board.png" alt="Applicants on a drag-and-drop board"/> |
| **CV read on the application page** | **Job form filled from an existing JD** |
| <img src="demo_images/application_detail_page.png" alt="CV shown on the application page"/> | <img src="demo_images/job_create_page.png" alt="Job form filled from a job description"/> |

<details>
<summary>More employer screens</summary>

| Dashboard | Job management |
|---|---|
| <img src="demo_images/employer_dashboard.png" alt="Employer dashboard"/> | <img src="demo_images/job_management_page.png" alt="Job management"/> |
| **Import a job description** | **Candidate search** |
| <img src="demo_images/jd_import.png" alt="Import a job description"/> | <img src="demo_images/candidate_search_page.png" alt="Candidate search"/> |
| **Company profile** | |
| <img src="demo_images/company_profile_page.png" alt="Company profile"/> | |

</details>

### Administrator

| Dashboard | Reports and statistics |
|---|---|
| <img src="demo_images/admin_dashboard.png" alt="Admin dashboard"/> | <img src="demo_images/admin_reports.png" alt="Reports and statistics"/> |

<details>
<summary>More admin screens</summary>

| Job moderation | Company moderation |
|---|---|
| <img src="demo_images/job_moderation_page.png" alt="Job moderation"/> | <img src="demo_images/company_moderation_page.png" alt="Company moderation"/> |
| **User management** | **Skill and language review** |
| <img src="demo_images/user_management_page.png" alt="User management"/> | <img src="demo_images/category_management_page.png" alt="Skill and language review"/> |

</details>

### Public pages, dark theme and mobile

<details>
<summary>Show screens</summary>

| Job search | Company page |
|---|---|
| <img src="demo_images/job_list_page.png" alt="Job search"/> | <img src="demo_images/company_detail_page.png" alt="Company page"/> |
| **Dark theme** | **Pricing** |
| <img src="demo_images/home_page_dark.png" alt="Home page in dark theme"/> | <img src="demo_images/pricing_page.png" alt="Pricing page"/> |
| **Home page after scrolling: skills tied to requirements** | **Sign in** |
| <img src="demo_images/home_page_story.png" alt="Home page scene joining profile skills to job requirements"/> | <img src="demo_images/sign_in_page.png" alt="Sign-in page"/> |

<img src="demo_images/mobile_applications.png" alt="Application history on a phone" width="260"/>

</details>

## Features

**Candidates**
- Search jobs by keyword, location, industry, work type and salary; save jobs and like companies.
- See a match score on every job in the list, sort by it, and read a job next to the list without leaving it.
- Build a CV with drag and drop in six templates and export it to PDF, or import one from a PDF or photo.
- See a match score with the skills that are missing, then ask the AI assistant for profile improvements and apply them one by one.
- Open the skill map to see which skill to learn next: try a skill and every open job is rescored at once, or pick a target job and get the missing skills in order.
- Get job alerts: every newly approved job is scored against your profile, and a good match reaches you by bell at once and in one daily email. You choose the minimum score or turn it off.
- Track applications, withdraw a pending one and re-apply (up to three times per job).
- Confirm an interview or ask for another time; interviews and saved-job deadlines appear in a calendar.

**Employers**
- Post a job by hand, or paste or upload a job description (Word, PDF, image) and let the form fill itself.
- Rank all applicants of a job by AI score and move them through a fixed workflow: pending → reviewed → interview → accepted or rejected, from a list or by dragging cards on a board.
- Read the submitted CV right on the application page.
- Schedule interviews on site, online or by phone, with automatic reminders to both sides.
- Close, extend and reopen jobs, and search the candidate pool on the Premium plan.

**Administrators**
- Approve or reject companies and jobs; a rejection always needs a reason, which is emailed to the employer.
- Lock and unlock accounts, grant plans, and review skills that candidates add themselves.
- Compare any period with the previous one (accounts, jobs, applications, revenue) and export to CSV or PDF.

**Everyone**
- Vietnamese and English interface, phone-friendly layout, and light and dark themes that switch at once without a reload.
- A home page for visitors that tells the matching story as you scroll: orange threads (candidates) and blue threads (jobs) join where skills meet requirements. Animation is turned off when the system asks for reduced motion.
- In-app notifications and email, optional two-factor sign-in by email, password reset.
- A chatbot (for candidates and employers) that searches live jobs and explains how to use the site.

### Plans

Payments are **simulated**: no real money is charged. Three months are 10% off and twelve months 20% off.

| Candidate | Free | Pro | Premium |
|---|---|---|---|
| Price per month | 0 | 49,000 VND | 99,000 VND |
| Saved CVs | 3 | 10 | Unlimited |
| AI profile advice per month | 3 | 30 | Unlimited |
| Premium CV templates | – | Yes | Yes |
| Chatbot questions per month | 30 | 300 | Unlimited |

| Employer | Free | Pro | Premium |
|---|---|---|---|
| Price per month | 0 | 499,000 VND | 1,490,000 VND |
| Open jobs | 2 | 10 | Unlimited |
| AI applicant ranking | – | Yes | Yes |
| Candidate search | – | – | Yes |
| Chatbot questions per month | 30 | 300 | Unlimited |

## AI

| Model | Runs on | Used for |
|---|---|---|
| `cv-jd-scorer`, fine-tuned from `paraphrase-multilingual-MiniLM-L12-v2` | backend-ml | Measuring how close a CV is to a job description, in Vietnamese and English |
| `qwen2.5:3b` | Ollama | Profile advice, chatbot answers, and a fallback for CVs and job descriptions the rules cannot read well |
| Tesseract OCR | backend-ml | Reading text from scanned PDFs and photos |

**Match score** = 45% content similarity + 40% required skills + 15% years of experience.

**Keeping answers honest.** The chatbot lists jobs from the database instead of letting the model write them. When the model helps read a CV, only values that appear word for word in the file are kept. When it helps with a job description, it only says which line each section starts on.

**Model weights are not in this repository** (about 470 MB). Without them the service uses the original multilingual model, so scores differ from the screenshots. To train your own, use [the notebook](backend-ml/notebooks/train_cv_jd_scorer.ipynb) and [its data](backend-ml/data/cv_jd_pairs.csv.gz); see [backend-ml/README.md](backend-ml/README.md).

## Architecture

```mermaid
flowchart LR
    U([Browser]) --> FE[frontend-app<br/>React + Vite]
    FE -->|REST + JWT| BE[backend-core<br/>Spring Boot]
    BE --> DB[(MySQL)]
    BE -->|internal API key| ML[backend-ml<br/>FastAPI]
    ML --> OL[Ollama<br/>qwen2.5:3b]
    BE -->|notification emails| MQ[[RabbitMQ]]
    MQ -->|consumer in backend-core| SMTP[SMTP<br/>Mailpit in dev]
    BE -->|sign-in codes, reset links| SMTP
    BE -.->|Chromium prints CV to PDF| FE
```

`backend-core` follows Domain-Driven Design with a hexagonal structure, split into four Maven modules:

| Module | Responsibility |
|---|---|
| `domain` | Business models and rules, repository interfaces; no Spring or JPA |
| `application` | Use cases, DTOs and ports to the outside world |
| `infrastructure` | Adapters: JPA, security, mail, RabbitMQ, PDF, file storage, AI client |
| `api` | REST controllers and error handling |

**Security in brief:** JWT sign-in, role and ownership checks on every request, per-IP rate limits, lockout after repeated wrong passwords, old sessions ended after a password change, and CV files served only to people allowed to see them.

## Quick start

You need **Docker Desktop**, plus **Node.js 20.19+** for the demo data script.

```bash
git clone https://github.com/JulianNguyen05/DA_Worklify.git
cd DA_Worklify

docker compose up -d --build                        # the first build takes a while
docker compose exec ollama ollama pull qwen2.5:3b   # first time only, about 1.9 GB

cd backend-core
node scripts/seed-demo-data.mjs                     # demo companies, jobs, candidates and accounts
```

Wait until http://localhost:8080/api/v1/health answers `UP` before running the last command, then open **http://localhost:5173** and choose **EN** in the top bar for English.

### Demo accounts

All demo accounts use the password `Demo@123456`. They are for local use only.

| Role | Email | What to try |
|---|---|---|
| Candidate (Pro) | `minh.nguyen@demo.worklify.test` | Match score, AI advice, interview invitation |
| Employer (Pro) | `hr.finnova@demo.worklify.test` | Rank applicants for *Backend Developer* |
| Employer (Premium) | `tuyendung.saomai@demo.worklify.test` | Candidate search |
| Administrator | `admin@demo.worklify.test` | Moderation and reports |

A full walkthrough is in [DEMO.md](DEMO.md) and the script is described in [backend-core/scripts/README.md](backend-core/scripts/README.md) (both in Vietnamese).

### Addresses

| Service | URL |
|---|---|
| Web app | http://localhost:5173 |
| API and Swagger UI | http://localhost:8080/swagger-ui.html |
| AI service docs | http://localhost:8000/docs |
| Mailpit (every email the app sends) | http://localhost:8025 |
| RabbitMQ (`worklify` / `worklify_password`) | http://localhost:15672 |
| phpMyAdmin | http://localhost:8089 |

Ports are open to your own machine only, because Mailpit holds sign-in codes and the databases use sample passwords.

## Development

Run the infrastructure in Docker and the backend and frontend on your machine. You need **JDK 21**. This compose file shares container names with the one in the root folder, so run only one of them at a time.

```bash
# 1. Infrastructure: MySQL, Mailpit, RabbitMQ, backend-ml, Ollama
cd backend-core
docker compose up -d

# 2. Backend
./mvnw clean install -DskipTests
./mvnw spring-boot:run -pl api -Dspring-boot.run.profiles=dev

# 3. Frontend, in another terminal
cd frontend-app
npm install
npm run dev
```

### Tests

```bash
cd backend-core && ./mvnw test   # JUnit 5, Mockito, MockMvc
cd frontend-app && npm test      # Vitest
cd backend-ml && pytest          # Python 3.11
```

GitHub Actions runs all three suites on every pull request, builds the frontend, and starts the real backend against a MySQL database created from `init.sql`.

<details>
<summary><b>Environment variables (backend-core)</b></summary>

| Variable | Default | Purpose |
|---|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Local MySQL on port 3307 | Database (the root compose file sets `SPRING_DATASOURCE_*`) |
| `JWT_SECRET` | Development value | Signs tokens; Base64 of at least 32 bytes (`openssl rand -base64 48`) |
| `INTERNAL_API_KEY` | Development value | Shared with backend-ml; at least 24 characters |
| `FRONTEND_BASE_URL` | `http://localhost:5173` | Used in email links |
| `CORS_ALLOWED_ORIGINS` | Frontend and `http://127.0.0.1:5173` | Origins allowed to call the API |
| `ML_BASE_URL` | `http://localhost:8000` | AI service |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | Mailpit on `localhost:1025` | SMTP |
| `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USERNAME`, `RABBITMQ_PASSWORD` | `localhost:5672` | RabbitMQ |
| `NOTIFICATION_QUEUE_ENABLED` | `true` | `false` sends notification emails straight over SMTP |
| `NOTIFICATION_RETRY_DELAYS` | `10s,1m,5m` | Wait before each retry |
| `JOB_ALERT_ENABLED` | `true` | Job alerts for candidates |
| `JOB_ALERT_INTERVAL`, `JOB_ALERT_EMAIL_DELAY` | `PT1M`, `PT10M` | How often new jobs are scored, and how long the alert email waits to group jobs |
| `RATE_LIMIT_ENABLED` | `true` | Per-IP rate limits |
| `APP_TIMEZONE` | `Asia/Ho_Chi_Minh` | Business time zone; the database stores UTC |
| `CV_PRINT_BASE_URL` | `http://localhost:5173/cv-print` | Page printed to PDF |

With the `prod` profile the backend refuses to start while `JWT_SECRET` or `INTERNAL_API_KEY` still has its development value. For backend-ml, `OLLAMA_MODEL` changes the language model.

</details>

<details>
<summary><b>Notification email queue (RabbitMQ)</b></summary>

Notification emails go through a queue so that a mail server outage does not lose them. If RabbitMQ itself is down, the app keeps working and sends each email once, directly.

| Queue | Meaning |
|---|---|
| `worklify.notification-email` | Waiting to be sent |
| `worklify.notification-email.retry-1`, `-2`, `-3` | Failed; retried after 10 seconds, 1 minute, 5 minutes |
| `worklify.notification-email.dead` | Failed four times; the reason is in the `x-worklify-last-error` header |

To resend failed emails, enable the plugin once, then open the `dead` queue and use **Move messages** to `worklify.notification-email`:

```bash
docker compose exec rabbitmq rabbitmq-plugins enable rabbitmq_shovel rabbitmq_shovel_management
```

</details>

<details>
<summary><b>Monitoring (Prometheus and Grafana)</b></summary>

Off by default. Start it from the root folder:

```bash
docker compose --profile monitoring up -d
```

- http://localhost:3000: Grafana dashboard with requests, errors, response times, email queue, memory and database connections
- http://localhost:9090/alerts: alerts for backend down, more than 5% server errors, and undeliverable emails

Every response carries an `X-Request-Id` header; search the logs for it to find the lines of that request.

</details>

## Project structure

```
DA_Worklify/
├── backend-core/        Spring Boot, four Maven modules
│   ├── domain/  application/  infrastructure/  api/
│   ├── scripts/         demo data
│   ├── init.sql         database schema
│   └── docker-compose.yml   infrastructure for development
├── backend-ml/          FastAPI: scoring, CV and JD reading, chatbot, training notebook
├── frontend-app/        React, Vite, Tailwind CSS
├── monitoring/          Prometheus and Grafana configuration
├── demo_images/         screenshots used here
├── DEMO.md              demo walkthrough (Vietnamese)
├── SUMMARY.md           one-page summary (English and Vietnamese)
└── docker-compose.yml   the whole system
```

## Credits

- The thread artwork started from the *Energy Fibres* example in [Motionsites-AI/claude-skill](https://github.com/Motionsites-AI/claude-skill) (MIT); the code here was written for Worklify.
- Scroll scenes on the home page use [anime.js](https://github.com/juliangarnier/anime).

---

<div align="center">

Built by **Julian Nguyen**

</div>
