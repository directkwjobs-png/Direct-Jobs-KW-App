# Comprehensive Architecture Audit: "COMPANIES" Browsing & Supabase Backend

This document provides a detailed, multi-perspective scan of all files, structures, and logic related to **COMPANIES** within the Direct Jobs KW application. This includes frontend UI, routing, data fetching, and the Supabase backend architecture.

---

## 1. Multi-Perspective Overview

The application treats "COMPANIES" in two primary contexts:
1.  **Companies as Users:** Browsing for talent (Job Seekers/Applicants).
2.  **Companies as Entities:** Being browsed by Job Seekers (Job Postings).

### A. The "Talent Browsing" Path (For Companies)
This is the primary flow where companies look for candidates.

| Component | File Path | Purpose |
| :--- | :--- | :--- |
| **Entry Screen** | [view.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/view.tsx) | Gateway for companies to choose browsing categories (Inside Kuwait, Outside, Part-time). |
| **Sector Selection** | [select.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/select.tsx) | Displays a grid of industrial sectors (Medical, Construction, etc.) for filtering applicants. |
| **Profession Choice** | [[sector].tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/%5Bsector%5D.tsx) | Drills down into specific professions within a sector (e.g., Nurse within Medical). |
| **Applicants List** | [applicants.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/%5Bsector%5D/applicants.tsx) | The core browsing engine that lists job seeker ads with infinite scroll and filtering. |
| **Applicant Details** | [ad-details.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/%5Bsector%5D/ad-details.tsx) | Full profile view of a candidate, including contact info and experience. |

### B. The "Job Search" Path (Company Content for Seekers)
How company-posted jobs are discovered.

| Component | File Path | Purpose |
| :--- | :--- | :--- |
| **Global Search** | [search.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/search.tsx) | Dual-mode search. When `CatalogMode` is "company", it searches for companies and their job postings. |

---

## 2. Supabase Backend & Database Structure

### A. Core Database Tables
| Table Name | Description | Key Fields |
| :--- | :--- | :--- |
| `employer_profiles` | Stores metadata for registered companies. | `id` (uuid), `full_name`, `company_name`, `email`. |
| `app_applications` | Stores ads created by Job Seekers (what companies browse). | `ad_title`, `full_name`, `nationality_code`, `experience_years`, `apply_case`. |
| `app_jobs` | Stores job postings created by companies. | `title`, `company_id`, `sector_code`, `job_type`, `salary_text`. |
| `app_sectors` | The top-level catalog categories. | `code`, `name_ar`, `name_en`, `image_url`. |
| `app_professions` | The specific job titles within sectors. | `id`, `sector_code`, `name_ar`, `name_en`. |
| `app_application_attachments` | Stores media (avatars) for job seeker ads. | `application_id`, `kind`, `storage_path`. |

### B. Data Fetching Logic (Direct & Indirect)
- **Direct Fetching:** Most screens use the `supabase` client directly via `import { supabase } from "@/src/lib/supabase"`.
- **Query Structure (Applicants):**
  ```typescript
  let q = supabase
    .from("app_applications")
    .select("...")
    .eq("mode", "direct_ad")
    .eq("payment_status", "paid")
    .eq("sector_code", sectorId);
  ```
- **Caching:** The app uses a custom caching layer for catalog data to ensure fast browsing:
  - `readCompanySectorsCache()` in [catalogPrefetch.ts](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/src/lib/catalogPrefetch.ts).
- **Edge Functions:**
  - `track_application_view`: Invoked when a company views an applicant's ad to increment the view counter server-side.

---

## 3. UI Implementation Details

### A. UI Elements & Sections
- **LinearGradient Headers:** All company screens use a consistent Orange gradient (`#ff9800` to `#f57c00`) to denote the "Employer" context.
- **UnifiedCard Component:** A reusable UI block used across `select.tsx` and `[sector].tsx` to display categories with images and blurhash placeholders.
- **PinBadge:** A visual indicator for "Pinned" ads (premium visibility), integrated into the applicant grid.
- **RTL Support:** Extensive use of `useI18n()` and `dirStyles` to handle Arabic (RTL) vs English (LTR) layouts dynamically.

### B. Filtering Mechanics
- **SmartFilter:** Uses `GlobalCatalogFilterContext` and `SmartFilterOverlayContext` to provide a cross-screen filtering experience.
- **Case Types:** Applicants are categorized into `inside` (local), `outside` (international), and `extra` (part-time/side jobs).

---

## 4. Backend Migrations & Security
- **Migrations Folder:** [supabase/migrations/](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/supabase/migrations/)
  - `20260506_create_employer_profiles.sql`: Defines the employer schema.
  - `20260507_employer_profile_auth_trigger.sql`: Handles automatic profile creation upon sign-up (currently in a minimal test state).
- **RLS (Row Level Security):**
  - Policies ensure that employers can only modify their own profile: `create policy employer_self_access on public.employer_profiles ... using (auth.uid() = id)`.

---

## 5. Summary of Files Scanned

### Frontend (Expo/React Native)
- [app/companies/view.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/view.tsx)
- [app/companies/sectors/select.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/select.tsx)
- [app/companies/sectors/[sector].tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/%5Bsector%5D.tsx)
- [app/companies/sectors/[sector]/applicants.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/%5Bsector%5D/applicants.tsx)
- [app/companies/sectors/[sector]/ad-details.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/companies/sectors/%5Bsector%5D/ad-details.tsx)
- [app/search.tsx](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/app/search.tsx)

### Backend & Libs
- [src/lib/supabase.ts](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/src/lib/supabase.ts)
- [src/lib/catalogPrefetch.ts](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/src/lib/catalogPrefetch.ts)
- [supabase/migrations/20260506_create_employer_profiles.sql](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/supabase/migrations/20260506_create_employer_profiles.sql)
- [supabase/migrations/20260507_employer_profile_auth_trigger.sql](file:///c:/Users/andro/DIRECT%20JOBS%20KW/Direct%20Jobs%20KW%20App/supabase/migrations/20260507_employer_profile_auth_trigger.sql)
