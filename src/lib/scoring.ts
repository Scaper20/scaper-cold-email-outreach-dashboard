import { Lead, LeadQuality, LeadPriority, WebsiteStatus, ScoringSettings } from "@/types";
import { supabase } from "./supabase";

export interface ScoreResult {
  score: number;
  score_reason: string;
  lead_quality: LeadQuality;
  priority: LeadPriority;
  has_website: boolean;
  has_email: boolean;
  has_phone: boolean;
  has_instagram: boolean;
  website_status: WebsiteStatus;
}

export async function getScoringSettings(): Promise<ScoringSettings> {
  const { data, error } = await supabase.from("scoring_settings").select("*").limit(1).single();
  if (error || !data) {
    // Return sensible defaults if none found (fallback)
    return {
      id: "",
      name: "Fallback Default",
      no_website_points: 35,
      outdated_website_points: 25,
      broken_website_points: 30,
      has_website_points: 5,
      unknown_website_points: 10,
      has_email_points: 20,
      has_phone_points: 15,
      has_instagram_points: 10,
      hotel_points: 15,
      real_estate_points: 15,
      medspa_points: 15,
      hvac_points: 12,
      roofing_points: 12,
      plumbing_points: 10,
      construction_points: 10,
      landscaping_points: 8,
      salon_points: 8,
      other_points: 5,
      website_problem_keyword_points: 15,
      buying_signal_keyword_points: 20,
      hot_threshold: 80,
      warm_threshold: 60,
      cold_threshold: 40,
      created_at: new Date().toISOString()
    };
  }
  return data as ScoringSettings;
}

export function calculateLeadScore(lead: Partial<Lead>, settings: ScoringSettings): ScoreResult {
  let score = 0;
  let reasons: string[] = [];

  const has_website = !!lead.website && lead.website.trim() !== "";
  const has_email = !!lead.email && lead.email.trim() !== "";
  const has_phone = !!lead.phone && lead.phone.trim() !== "";
  const has_instagram = !!lead.instagram && lead.instagram.trim() !== "";
  
  let website_status: WebsiteStatus = lead.website_status as WebsiteStatus || "Unknown";
  if (!has_website) {
    website_status = "No Website";
  }
  
  // Basic Completeness
  if (has_email) { score += settings.has_email_points; reasons.push("has email"); }
  if (has_phone) { score += settings.has_phone_points; reasons.push("has phone"); }
  if (has_instagram) { score += settings.has_instagram_points; reasons.push("has instagram"); }

  // Website Opportunity
  if (website_status === "No Website" || !has_website) {
    score += settings.no_website_points;
    reasons.push("no website");
  } else if (website_status === "Broken Website") {
    score += settings.broken_website_points;
    reasons.push("broken website");
  } else if (website_status === "Outdated Website") {
    score += settings.outdated_website_points;
    reasons.push("outdated website");
  } else if (website_status === "Has Website") {
    score += settings.has_website_points;
    reasons.push("has website");
  } else if (website_status === "Unknown") {
    score += settings.unknown_website_points;
    reasons.push("unknown website status");
  }

  // Niche Value
  const nicheLower = (lead.niche || "").toLowerCase();
  let nicheMatched = false;
  
  if (nicheLower.includes("hotel")) { score += settings.hotel_points; nicheMatched = true; }
  else if (nicheLower.includes("real estate")) { score += settings.real_estate_points; nicheMatched = true; }
  else if (nicheLower.includes("medspa")) { score += settings.medspa_points; nicheMatched = true; }
  else if (nicheLower.includes("hvac")) { score += settings.hvac_points; nicheMatched = true; }
  else if (nicheLower.includes("roofing")) { score += settings.roofing_points; nicheMatched = true; }
  else if (nicheLower.includes("plumb")) { score += settings.plumbing_points; nicheMatched = true; }
  else if (nicheLower.includes("construction")) { score += settings.construction_points; nicheMatched = true; }
  else if (nicheLower.includes("landscape")) { score += settings.landscaping_points; nicheMatched = true; }
  else if (nicheLower.includes("salon")) { score += settings.salon_points; nicheMatched = true; }
  else if (lead.niche && lead.niche.trim() !== "") { score += settings.other_points; nicheMatched = true; }

  if (nicheMatched) {
    reasons.push("in target niche");
  }

  // Notes Keyword Signals
  const notesLower = (lead.notes || "").toLowerCase();
  
  const negativeKeywords = [
    "outdated", "slow", "broken", "no booking", "poor design", "bad mobile", "no cta", "needs revamp", "weak website", "old website", "no website", "website missing", "no online presence"
  ];
  if (negativeKeywords.some(kw => notesLower.includes(kw))) {
    score += settings.website_problem_keyword_points;
    reasons.push("notes indicate website opportunity");
  }

  const positiveKeywords = [
    "interested", "replied", "asked price", "booked call", "wants website", "follow up", "requested quote", "wants redesign", "needs website"
  ];
  if (positiveKeywords.some(kw => notesLower.includes(kw))) {
    score += settings.buying_signal_keyword_points;
    reasons.push("notes indicate high interest");
  }

  // Cap Score
  score = Math.min(Math.max(score, 0), 100);

  let lead_quality: LeadQuality = "Unrated";
  let priority: LeadPriority = "Low";

  if (score >= settings.hot_threshold) {
    lead_quality = "Hot";
    priority = "Hot";
  } else if (score >= settings.warm_threshold) {
    lead_quality = "Warm";
    priority = "High";
  } else if (score >= settings.cold_threshold) {
    lead_quality = "Cold";
    priority = "Normal";
  } else if (score > 0) {
    lead_quality = "Weak";
    priority = "Low";
  } else {
    lead_quality = "Unrated";
    priority = "Low";
  }

  const score_reason = `Score is ${score} because this lead ${reasons.join(", ")}.`;

  return {
    score,
    score_reason,
    lead_quality,
    priority,
    has_website,
    has_email,
    has_phone,
    has_instagram,
    website_status
  };
}
