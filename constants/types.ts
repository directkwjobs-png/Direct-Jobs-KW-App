export type UserRole = 'job_seeker' | 'company' | 'advertiser';

export type Sector = 
  | 'construction'
  | 'medical'
  | 'delivery'
  | 'education'
  | 'hospitality'
  | 'security';

export interface User {
  fullName: string;
  username: string;
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  nationality?: string;
  country_of_residency?: string;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export interface JobSeekerProfile extends User {
  role: 'job_seeker';
  bio?: string;
  experience?: string;
  education?: string;
  skills?: string[];
  cv?: string;
  appliedJobs: string[];
}

export interface CompanyProfile extends User {
  role: 'company';
  companyName: string;
  sector: Sector;
  description?: string;
  location?: string;
  postedJobs: string[];
}

export interface Job {
  id: string;
  title: string;
  companyId: string;
  companyName: string;
  sector: Sector;
  description: string;
  requirements: string[];
  salary?: string;
  location: string;
  type: 'full_time' | 'part_time' | 'contract';
  postedAt: string;
  applications: number;
}

export interface JobApplication {
  id: string;
  jobId: string;
  userId: string;
  status: 'pending' | 'reviewed' | 'accepted' | 'rejected';
  appliedAt: string;
  paymentStatus: 'pending' | 'completed';
  paymentId?: string;
}

export interface Applicant {
  id: string;
  name: string;
  email: string;
  phone: string;
  bio?: string;
  experience?: string;
  education?: string;
  skills?: string[];
  cv?: string;
  appliedAt: string;
  status: 'pending' | 'reviewed' | 'accepted' | 'rejected';
}

export function isOtherProfession(p?: {
  profession_code?: string | null;
  name_key?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
} | null): boolean {
  if (!p) return false;
  const code = (p.profession_code || "").toLowerCase().trim();
  const key = (p.name_key || "").toLowerCase().trim();
  const ar = (p.name_ar || "").toLowerCase().trim();
  const en = (p.name_en || "").toLowerCase().trim();

  if (code === "other" || code === "other_profession" || code.endsWith("_other")) return true;
  if (key === "common.otherprofession" || key.includes("otherprofession")) return true;
  if (ar === "أخرى" || ar === "مهنة أخرى" || ar.includes("مهنة أخرى")) return true;
  if (en === "other" || en === "other profession" || en.includes("other profession")) return true;

  return false;
}

