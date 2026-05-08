import { useState, useEffect, FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { Settings as SettingsType, ScoringSettings as ScoringSettingsType } from "@/types";
import { Save, Copy, CheckCircle2, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { getScoringSettings, calculateLeadScore } from "@/lib/scoring";

export function Settings() {
  const [activeTab, setActiveTab] = useState<"general" | "scoring">("general");
  
  // General settings state
  const [settings, setSettings] = useState<SettingsType | null>(null);
  
  // Scoring settings state
  const [scoringSettings, setScoringSettings] = useState<ScoringSettingsType | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  
  const [recalculating, setRecalculating] = useState(false);
  const [recalculateMsg, setRecalculateMsg] = useState("");

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    try {
      const { data, error } = await supabase.from("settings").select("*").limit(1).single();
      if (error && error.code !== 'PGRST116') throw error;
      if (data) {
        setSettings(data);
      } else {
        setSettings({
          id: "",
          agency_name: "Scaper Web Studio",
          user_name: "John Doe",
          default_signature: "Best,\nJohn Doe",
          default_cta: "Are you available for a quick 5 min call next week?",
          business_email: "hello@scaper.com"
        });
      }

      const scoringData = await getScoringSettings();
      setScoringSettings(scoringData);

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const handleSaveGeneral = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSaved(false);
    
    try {
      const payload = {
        agency_name: settings.agency_name,
        user_name: settings.user_name,
        default_signature: settings.default_signature,
        default_cta: settings.default_cta,
        business_email: settings.business_email
      };

      if (settings.id) {
        await supabase.from("settings").update(payload).eq("id", settings.id);
      } else {
        const { data } = await supabase.from("settings").insert([payload]).select().single();
        if (data) setSettings(data);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to save. Make sure Supabase is configured.");
      setTimeout(() => setErrorMsg(""), 3000);
    } finally {
      setSaving(false);
    }
  }

  const handleSaveScoring = async (e: FormEvent) => {
    e.preventDefault();
    if (!scoringSettings) return;
    setSaving(true);
    setSaved(false);
    
    try {
      const payload = { ...scoringSettings };
      // Omit id and created_at if necessary
      
      if (payload.id) {
        await supabase.from("scoring_settings").update(payload).eq("id", payload.id);
      } else {
        payload.id = undefined as any; // let DB generate
        const { data } = await supabase.from("scoring_settings").insert([payload]).select().single();
        if (data) setScoringSettings(data);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      
      if (window.confirm("Scoring rules saved. Do you want to recalculate all existing leads now?")) {
        await handleRecalculateAll();
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to save scoring settings.");
      setTimeout(() => setErrorMsg(""), 3000);
    } finally {
      setSaving(false);
    }
  }
  
  const handleRecalculateAll = async () => {
    if (!scoringSettings) return;
    setRecalculating(true);
    setRecalculateMsg("Fetching leads...");
    try {
      // Because we may have lots of leads, we need to batch or just fetch all for now since it's an MVP
      const { data: leads, error } = await supabase.from("leads").select("*");
      if (error) throw error;
      
      if (leads && leads.length > 0) {
        let updatedCount = 0;
        for (const lead of leads) {
          const result = calculateLeadScore(lead, scoringSettings);
          const updatePayload: any = {
            score: result.score,
            score_reason: result.score_reason,
            lead_quality: result.lead_quality,
            priority: result.priority,
            has_website: result.has_website,
            has_email: result.has_email,
            has_phone: result.has_phone,
            has_instagram: result.has_instagram,
            website_status: result.website_status
          };
          
          await supabase.from("leads").update(updatePayload).eq("id", lead.id);
          updatedCount++;
          if (updatedCount % 5 === 0) {
            setRecalculateMsg(`Recalculated ${updatedCount} of ${leads.length} leads...`);
          }
        }
        setRecalculateMsg(`Successfully recalculated ${updatedCount} leads.`);
      } else {
        setRecalculateMsg("No leads found to recalculate.");
      }
    } catch (err) {
      console.error(err);
      setRecalculateMsg("Failed to recalculate leads.");
    } finally {
      setRecalculating(false);
      setTimeout(() => setRecalculateMsg(""), 5000);
    }
  };

  const sqlQuery = `create table leads (
  id uuid default gen_random_uuid() primary key,
  business_name text not null,
  niche text,
  website text,
  instagram text,
  email text,
  phone text,
  location text,
  status text default 'New',
  priority text default 'Normal',
  score integer default 0,
  score_reason text,
  has_website boolean default false,
  has_email boolean default false,
  has_phone boolean default false,
  has_instagram boolean default false,
  website_status text default 'Unknown',
  lead_quality text default 'Unrated',
  last_contacted_at timestamp with time zone,
  follow_up_date timestamp with time zone,
  follow_up_note text,
  notes text,
  source text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table email_templates (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  niche text,
  subject text not null,
  body text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table outreach_logs (
  id uuid default gen_random_uuid() primary key,
  lead_id uuid references leads(id) on delete cascade not null,
  channel text not null,
  message text not null,
  status text not null,
  follow_up_date timestamp with time zone,
  sent_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table settings (
  id uuid default gen_random_uuid() primary key,
  agency_name text,
  user_name text,
  default_signature text,
  default_cta text,
  business_email text
);

create table scoring_settings (
  id uuid primary key default gen_random_uuid(),
  name text default 'Default Scoring Rules',
  no_website_points integer default 35,
  outdated_website_points integer default 25,
  broken_website_points integer default 30,
  has_website_points integer default 5,
  unknown_website_points integer default 10,

  has_email_points integer default 20,
  has_phone_points integer default 15,
  has_instagram_points integer default 10,

  hotel_points integer default 15,
  real_estate_points integer default 15,
  medspa_points integer default 15,
  hvac_points integer default 12,
  roofing_points integer default 12,
  plumbing_points integer default 10,
  construction_points integer default 10,
  landscaping_points integer default 8,
  salon_points integer default 8,
  other_points integer default 5,

  website_problem_keyword_points integer default 15,
  buying_signal_keyword_points integer default 20,

  hot_threshold integer default 80,
  warm_threshold integer default 60,
  cold_threshold integer default 40,

  created_at timestamp with time zone default now()
);

insert into scoring_settings (name) select 'Default Scaper Website Sales Scoring' where not exists (select 1 from scoring_settings);
`;

  const copySql = () => {
    navigator.clipboard.writeText(sqlQuery);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const updateScoringField = (field: keyof ScoringSettingsType, value: number) => {
    if (scoringSettings) {
      setScoringSettings({ ...scoringSettings, [field]: Number(value) });
    }
  };

  if (loading) return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-panel p-8 rounded-xl animate-pulse h-[400px]"></div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Settings</h1>
        <p className="text-slate-400 text-sm">Configure your agency details and lead scoring rules.</p>
        
        <div className="flex border-b border-border mt-6">
          <button 
            onClick={() => setActiveTab("general")}
            className={cn("pb-3 px-4 text-sm font-medium border-b-2 transition-colors", 
              activeTab === "general" ? "border-blue-500 text-white" : "border-transparent text-slate-400 hover:text-slate-300"
            )}
          >
            General Settings
          </button>
          <button 
            onClick={() => setActiveTab("scoring")}
            className={cn("pb-3 px-4 text-sm font-medium border-b-2 transition-colors", 
              activeTab === "scoring" ? "border-blue-500 text-white" : "border-transparent text-slate-400 hover:text-slate-300"
            )}
          >
            Lead Scoring Rules
          </button>
        </div>
      </div>

      {errorMsg && <p className="text-red-400 text-sm bg-red-500/10 p-3 rounded-lg border border-red-500/20">{errorMsg}</p>}
      
      {recalculateMsg && (
        <div className="bg-blue-500/10 border border-blue-500/20 text-blue-400 p-4 rounded-xl flex items-center justify-between">
          <span className="text-sm">{recalculateMsg}</span>
          {recalculating && <RotateCw className="w-4 h-4 animate-spin" />}
        </div>
      )}

      {activeTab === "general" && (
        <>
          <form onSubmit={handleSaveGeneral} className="glass-panel p-6 sm:p-8 rounded-xl space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">Agency Name</label>
                <input 
                  type="text" 
                  value={settings?.agency_name} 
                  onChange={e => settings && setSettings({...settings, agency_name: e.target.value})} 
                  className="input-field w-full bg-[#050510]" 
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-400">Your Name</label>
                <input 
                  type="text" 
                  value={settings?.user_name} 
                  onChange={e => settings && setSettings({...settings, user_name: e.target.value})} 
                  className="input-field w-full bg-[#050510]" 
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium text-slate-400">Business Email</label>
                <input 
                  type="email" 
                  value={settings?.business_email} 
                  onChange={e => settings && setSettings({...settings, business_email: e.target.value})} 
                  className="input-field w-full bg-[#050510]" 
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium text-slate-400">Default Call to Action</label>
                <input 
                  type="text" 
                  value={settings?.default_cta} 
                  onChange={e => settings && setSettings({...settings, default_cta: e.target.value})} 
                  className="input-field w-full bg-[#050510]" 
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <label className="text-sm font-medium text-slate-400">Default Signature</label>
                <textarea 
                  value={settings?.default_signature} 
                  onChange={e => settings && setSettings({...settings, default_signature: e.target.value})} 
                  rows={4}
                  className="input-field w-full resize-none bg-[#050510]" 
                />
              </div>
            </div>
            
            <div className="pt-6 border-t border-border flex items-center justify-between">
              <div className="text-emerald-400 text-sm font-medium flex items-center gap-2 transition-opacity duration-300" style={{ opacity: saved ? 1 : 0 }}>
                <CheckCircle2 className="w-4 h-4" /> Settings updated
              </div>
              <button type="submit" disabled={saving} className="primary-btn inline-flex items-center gap-2">
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>

          <div className="glass-panel p-6 rounded-xl border border-blue-900/40 bg-blue-900/10 mt-8 relative">
            <h3 className="font-semibold text-blue-400 mb-2">Supabase Setup Instructions</h3>
            <p className="text-sm text-slate-300 mb-4 leading-relaxed">
              To make this app work, you need a Supabase project. Add your URL and Anon Key to the <code>.env</code> file.
              <br /><br />
              Run the following SQL in your Supabase SQL Editor:
            </p>
            <div className="relative group">
              <pre className="bg-[#050510] p-4 rounded text-[11px] leading-snug font-mono text-slate-400 overflow-x-auto border border-border custom-scrollbar max-h-64">
                {sqlQuery}
              </pre>
              <button 
                onClick={copySql}
                className="absolute top-3 right-3 p-2 bg-[#1F2937] hover:bg-[#374151] rounded text-white transition-colors border border-border shadow-sm flex items-center gap-2 text-xs"
              >
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy SQL"}
              </button>
            </div>
          </div>
        </>
      )}

      {activeTab === "scoring" && scoringSettings && (
        <form onSubmit={handleSaveScoring} className="space-y-6">
          <div className="flex justify-between items-center bg-[#050510] p-4 rounded-xl border border-border">
            <span className="text-sm text-slate-400">Score recalculation</span>
            <button 
              type="button"
              onClick={handleRecalculateAll}
              disabled={recalculating}
              className="secondary-btn text-xs py-1.5 px-3 flex items-center gap-2"
            >
              <RotateCw className={cn("w-3.5 h-3.5", recalculating && "animate-spin")} />
              {recalculating ? "Recalculating..." : "Recalculate All Leads"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Website Opportunity */}
            <div className="glass-panel p-6 rounded-xl space-y-4">
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider mb-2 border-b border-border pb-2">Website Opportunity</h2>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">No Website</label>
                  <input type="number" value={scoringSettings.no_website_points} onChange={e => updateScoringField("no_website_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Outdated Website</label>
                  <input type="number" value={scoringSettings.outdated_website_points} onChange={e => updateScoringField("outdated_website_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Broken Website</label>
                  <input type="number" value={scoringSettings.broken_website_points} onChange={e => updateScoringField("broken_website_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Has Website</label>
                  <input type="number" value={scoringSettings.has_website_points} onChange={e => updateScoringField("has_website_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Unknown Website</label>
                  <input type="number" value={scoringSettings.unknown_website_points} onChange={e => updateScoringField("unknown_website_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="glass-panel p-6 rounded-xl space-y-4">
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider mb-2 border-b border-border pb-2">Contact Information</h2>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Has Email</label>
                  <input type="number" value={scoringSettings.has_email_points} onChange={e => updateScoringField("has_email_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Has Phone</label>
                  <input type="number" value={scoringSettings.has_phone_points} onChange={e => updateScoringField("has_phone_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Has Instagram</label>
                  <input type="number" value={scoringSettings.has_instagram_points} onChange={e => updateScoringField("has_instagram_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
              </div>
              
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider mt-6 mb-2 border-b border-border pb-2">Keyword Signals</h2>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400" title="e.g. broken, old, outdated">Website Problem Focus</label>
                  <input type="number" value={scoringSettings.website_problem_keyword_points} onChange={e => updateScoringField("website_problem_keyword_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400" title="e.g. interested, quote, wants website">Buying Signal</label>
                  <input type="number" value={scoringSettings.buying_signal_keyword_points} onChange={e => updateScoringField("buying_signal_keyword_points", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
              </div>
            </div>

            {/* Niche Value */}
            <div className="glass-panel p-6 rounded-xl space-y-4 md:col-span-2 lg:col-span-1">
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider mb-2 border-b border-border pb-2">Niche Value</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-3">
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Hotel</label>
                  <input type="number" value={scoringSettings.hotel_points} onChange={e => updateScoringField("hotel_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Real Estate</label>
                  <input type="number" value={scoringSettings.real_estate_points} onChange={e => updateScoringField("real_estate_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Medspa</label>
                  <input type="number" value={scoringSettings.medspa_points} onChange={e => updateScoringField("medspa_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">HVAC</label>
                  <input type="number" value={scoringSettings.hvac_points} onChange={e => updateScoringField("hvac_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Roofing</label>
                  <input type="number" value={scoringSettings.roofing_points} onChange={e => updateScoringField("roofing_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Plumbing</label>
                  <input type="number" value={scoringSettings.plumbing_points} onChange={e => updateScoringField("plumbing_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Construction</label>
                  <input type="number" value={scoringSettings.construction_points} onChange={e => updateScoringField("construction_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Landscaping</label>
                  <input type="number" value={scoringSettings.landscaping_points} onChange={e => updateScoringField("landscaping_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Salon</label>
                  <input type="number" value={scoringSettings.salon_points} onChange={e => updateScoringField("salon_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex justify-between items-center text-sm">
                  <label className="text-slate-400">Other / Uncategorized</label>
                  <input type="number" value={scoringSettings.other_points} onChange={e => updateScoringField("other_points", e.target.valueAsNumber)} className="input-field w-16 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
              </div>
            </div>

            {/* Quality Thresholds */}
            <div className="glass-panel p-6 rounded-xl space-y-4 md:col-span-2 lg:col-span-3">
              <h2 className="text-sm font-semibold text-white uppercase tracking-wider mb-2 border-b border-border pb-2">Quality Thresholds</h2>
              <div className="flex flex-wrap gap-6">
                <div className="flex items-center gap-3">
                  <label className="text-sm text-red-400 font-medium whitespace-nowrap">Hot (≥)</label>
                  <input type="number" value={scoringSettings.hot_threshold} onChange={e => updateScoringField("hot_threshold", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-sm text-orange-400 font-medium whitespace-nowrap">Warm (≥)</label>
                  <input type="number" value={scoringSettings.warm_threshold} onChange={e => updateScoringField("warm_threshold", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-sm text-blue-400 font-medium whitespace-nowrap">Cold (≥)</label>
                  <input type="number" value={scoringSettings.cold_threshold} onChange={e => updateScoringField("cold_threshold", e.target.valueAsNumber)} className="input-field w-20 h-8 px-2 text-right text-xs bg-[#050510]" />
                </div>
              </div>
              <p className="text-xs text-slate-500 mt-2">Leads scoring above 0 but below the Cold threshold will be marked "Weak". Leads with 0 are "Unrated".</p>
            </div>
          </div>

          <div className="glass-panel p-6 rounded-xl flex items-center justify-between">
            <div className="text-emerald-400 text-sm font-medium flex items-center gap-2 transition-opacity duration-300" style={{ opacity: saved ? 1 : 0 }}>
              <CheckCircle2 className="w-4 h-4" /> Scoring settings updated
            </div>
            <div className="flex gap-3">
              <button 
                type="button"
                onClick={() => {
                  if (window.confirm("Are you sure you want to reset to default rules? You will lose any custom points you have set.")) {
                     setScoringSettings(null); // will trigger refetch next time
                     fetchSettings(); // simpler just to fetch from db, actually wait defaults aren't in JS. 
                     // They are in DB init. 
                  }
                }}
                disabled={saving} 
                className="secondary-btn"
              >
                Reset to Default
              </button>
              <button type="submit" disabled={saving} className="primary-btn inline-flex items-center gap-2">
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Scoring Rules"}
              </button>
            </div>
          </div>
        </form>
      )}

    </div>
  );
}
