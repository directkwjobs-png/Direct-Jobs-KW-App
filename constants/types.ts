export type UserRole = 'job_seeker' | 'company';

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
