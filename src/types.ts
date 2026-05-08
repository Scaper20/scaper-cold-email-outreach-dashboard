export type LeadStatus = "New" | "Contacted" | "Followed Up" | "Interested" | "Not Interested" | "Closed";
export type LeadPriority = "Low" | "Normal" | "High" | "Hot";
export type LeadQuality = "Hot" | "Warm" | "Cold" | "Weak" | "Unrated";
export type WebsiteStatus = "Has Website" | "No Website" | "Broken Website" | "Outdated Website" | "Unknown";

export interface Lead {
  id: string;
  business_name: string;
  niche: string;
  website?: string;
  instagram?: string;
  email?: string;
  phone?: string;
  location?: string;
  status: LeadStatus;
  priority?: LeadPriority;
  score?: number;
  score_reason?: string;
  has_website?: boolean;
  has_email?: boolean;
  has_phone?: boolean;
  has_instagram?: boolean;
  website_status?: WebsiteStatus;
  lead_quality?: LeadQuality;
  last_contacted_at?: string | null;
  follow_up_date?: string | null;
  follow_up_note?: string;
  notes?: string;
  source?: string;
  created_at: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  niche: string;
  subject: string;
  body: string;
  created_at: string;
}

export interface OutreachLog {
  id: string;
  lead_id: string;
  channel: string;
  message: string;
  status: string;
  follow_up_date?: string | null;
  sent_at: string;
  leads?: Partial<Lead>;
}

export interface Settings {
  id: string;
  agency_name: string;
  user_name: string;
  default_signature: string;
  default_cta: string;
  business_email: string;
}

export interface ScoringSettings {
  id: string;
  name: string;
  no_website_points: number;
  outdated_website_points: number;
  broken_website_points: number;
  has_website_points: number;
  unknown_website_points: number;
  has_email_points: number;
  has_phone_points: number;
  has_instagram_points: number;
  hotel_points: number;
  real_estate_points: number;
  medspa_points: number;
  hvac_points: number;
  roofing_points: number;
  plumbing_points: number;
  construction_points: number;
  landscaping_points: number;
  salon_points: number;
  other_points: number;
  website_problem_keyword_points: number;
  buying_signal_keyword_points: number;
  hot_threshold: number;
  warm_threshold: number;
  cold_threshold: number;
  created_at: string;
}
