import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Lead } from "@/types";
import { Plus, Search, Filter, Inbox, ChevronDown, CheckCircle2, RotateCw } from "lucide-react";
import { statusColors, priorityColors, qualityColors, cn } from "@/lib/utils";
import { format, isToday, isBefore, startOfDay, isAfter } from "date-fns";
import { calculateLeadScore } from "@/lib/scoring";

export function Leads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  // Filters
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [nicheFilter, setNicheFilter] = useState("All");
  const [followUpFilter, setFollowUpFilter] = useState("All");
  const [qualityFilter, setQualityFilter] = useState("All");
  const [websiteStatusFilter, setWebsiteStatusFilter] = useState("All");
  const [scoreRangeFilter, setScoreRangeFilter] = useState("All");
  const [sortOption, setSortOption] = useState("Newest First");
  const [recalculating, setRecalculating] = useState(false);

  const [uniqueNiches, setUniqueNiches] = useState<string[]>([]);

  useEffect(() => {
    fetchLeads();
  }, []);

  async function fetchLeads() {
    try {
      const { data, error } = await supabase
        .from("leads")
        .select("*")
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      setLeads(data || []);
      
      const niches = Array.from(new Set((data || []).map(l => l.niche).filter(Boolean))) as string[];
      setUniqueNiches(niches.sort());

    } catch (error) {
      console.error("Error fetching leads:", error);
    } finally {
      setLoading(false);
    }
  }

  const filteredLeads = leads.filter(l => {
    if (search && !l.business_name.toLowerCase().includes(search.toLowerCase()) && !(l.niche && l.niche.toLowerCase().includes(search.toLowerCase()))) return false;
    
    if (statusFilter !== "All" && l.status !== statusFilter) return false;
    if (priorityFilter !== "All" && (l.priority || "Normal") !== priorityFilter) return false;
    if (nicheFilter !== "All" && l.niche !== nicheFilter) return false;
    if (qualityFilter !== "All" && l.lead_quality !== qualityFilter) return false;
    if (websiteStatusFilter !== "All" && l.website_status !== websiteStatusFilter) return false;
    
    if (scoreRangeFilter !== "All") {
      const score = l.score || 0;
      if (scoreRangeFilter === "80-100" && score < 80) return false;
      if (scoreRangeFilter === "60-79" && (score < 60 || score > 79)) return false;
      if (scoreRangeFilter === "40-59" && (score < 40 || score > 59)) return false;
      if (scoreRangeFilter === "1-39" && (score < 1 || score > 39)) return false;
      if (scoreRangeFilter === "0" && score !== 0) return false;
    }

    if (followUpFilter !== "All") {
      if (followUpFilter === "No Follow-up Set" && l.follow_up_date) return false;
      if (followUpFilter !== "No Follow-up Set" && !l.follow_up_date) return false;
      
      if (l.follow_up_date) {
        const date = new Date(l.follow_up_date);
        const todayStr = startOfDay(new Date());
        if (followUpFilter === "Overdue" && !isBefore(date, todayStr)) return false;
        if (followUpFilter === "Due Today" && !isToday(date)) return false;
        if (followUpFilter === "Upcoming" && (!isAfter(date, new Date()) || isToday(date))) return false;
      }
    }

    return true;
  }).sort((a, b) => {
    if (sortOption === "Newest First") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (sortOption === "Oldest First") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (sortOption === "Highest Score First") return (b.score || 0) - (a.score || 0);
    if (sortOption === "Lowest Score First") return (a.score || 0) - (b.score || 0);
    if (sortOption === "Follow-up Date") {
      if (!a.follow_up_date) return 1;
      if (!b.follow_up_date) return -1;
      return new Date(a.follow_up_date).getTime() - new Date(b.follow_up_date).getTime();
    }
    return 0;
  });

  const handleRecalculateScores = async () => {
    setRecalculating(true);
    try {
      const { getScoringSettings } = await import("@/lib/scoring");
      const scoringSettings = await getScoringSettings();
      
      const updates = leads.map(lead => {
        const scoring = calculateLeadScore(lead, scoringSettings);
        return {
          id: lead.id,
          ...scoring
        };
      });

      // Update in batches (simple for loop)
      for (const update of updates) {
        await supabase.from("leads").update({
          score: update.score,
          score_reason: update.score_reason,
          lead_quality: update.lead_quality,
          priority: update.priority,
          has_website: update.has_website,
          has_email: update.has_email,
          has_phone: update.has_phone,
          has_instagram: update.has_instagram,
          website_status: update.website_status
        }).eq("id", update.id);
      }
      
      await fetchLeads();
    } catch (err) {
      console.error("Error recalculating:", err);
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Leads</h1>
          <p className="text-slate-400 text-sm">Manage and track your outreach targets.</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={handleRecalculateScores} 
            disabled={recalculating}
            className="secondary-btn inline-flex items-center gap-2"
          >
            <RotateCw className={cn("w-4 h-4", recalculating && "animate-spin")} /> 
            {recalculating ? "Recalculating..." : "Recalculate Scores"}
          </button>
          <Link to="/leads/new" className="primary-btn inline-flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Lead
          </Link>
        </div>
      </div>

      <div className="glass-panel rounded-xl overflow-hidden">
        <div className="p-4 border-b border-border flex flex-col gap-4 bg-[#0A0D16]">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search by business name or niche..." 
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="input-field w-full pl-9 bg-[#050510]"
              />
            </div>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={cn("secondary-btn inline-flex items-center justify-center gap-2 transition-colors", showFilters && "bg-white/10 text-white")}
            >
              <Filter className="w-4 h-4" /> Filters <ChevronDown className={cn("w-3 h-3 transition-transform", showFilters && "rotate-180")} />
            </button>
          </div>
          
          {showFilters && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4 pt-2 pb-2 animate-in fade-in slide-in-from-top-2">
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Lead Quality</label>
                <select value={qualityFilter} onChange={e => setQualityFilter(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="All">All Qualities</option>
                  <option value="Hot">Hot</option>
                  <option value="Warm">Warm</option>
                  <option value="Cold">Cold</option>
                  <option value="Weak">Weak</option>
                  <option value="Unrated">Unrated</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Score Range</label>
                <select value={scoreRangeFilter} onChange={e => setScoreRangeFilter(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="All">All Scores</option>
                  <option value="80-100">80-100</option>
                  <option value="60-79">60-79</option>
                  <option value="40-59">40-59</option>
                  <option value="1-39">1-39</option>
                  <option value="0">0</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Website Status</label>
                <select value={websiteStatusFilter} onChange={e => setWebsiteStatusFilter(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="All">All Website Statuses</option>
                  <option value="Has Website">Has Website</option>
                  <option value="No Website">No Website</option>
                  <option value="Broken Website">Broken Website</option>
                  <option value="Outdated Website">Outdated Website</option>
                  <option value="Unknown">Unknown</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Status</label>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="All">All Statuses</option>
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Followed Up">Followed Up</option>
                  <option value="Interested">Interested</option>
                  <option value="Not Interested">Not Interested</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Priority</label>
                <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="All">All Priorities</option>
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Hot">Hot</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Follow-up Due</label>
                <select value={followUpFilter} onChange={e => setFollowUpFilter(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="All">All</option>
                  <option value="Overdue">Overdue</option>
                  <option value="Due Today">Due Today</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="No Follow-up Set">No Follow-up Set</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Niche</label>
                <select value={nicheFilter} onChange={e => setNicheFilter(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="All">All Niches</option>
                  {uniqueNiches.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-400 mb-1 block">Sort</label>
                <select value={sortOption} onChange={e => setSortOption(e.target.value)} className="input-field w-full text-sm bg-[#050510]">
                  <option value="Highest Score First">Highest Score First</option>
                  <option value="Lowest Score First">Lowest Score First</option>
                  <option value="Newest First">Newest First</option>
                  <option value="Oldest First">Oldest First</option>
                  <option value="Follow-up Date">Follow-up Date</option>
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="overflow-x-auto min-h-[400px]">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-400 uppercase bg-[#0f1422] border-b border-border whitespace-nowrap">
              <tr>
                <th className="px-5 py-4 font-semibold tracking-wider">Score</th>
                <th className="px-5 py-4 font-semibold tracking-wider">Business / Niche</th>
                <th className="px-5 py-4 font-semibold tracking-wider">Status / Priority</th>
                <th className="px-5 py-4 font-semibold tracking-wider">Website Info</th>
                <th className="px-5 py-4 font-semibold tracking-wider">Follow-up</th>
                <th className="px-5 py-4 text-right font-semibold tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="animate-pulse flex flex-col items-center">
                      <div className="h-4 w-32 bg-slate-800 rounded mb-4"></div>
                      <div className="h-3 w-48 bg-slate-800 rounded"></div>
                    </div>
                  </td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-slate-800/50 flex items-center justify-center mb-3">
                        <Inbox className="w-6 h-6 text-slate-500" />
                      </div>
                      <h3 className="text-white font-medium mb-1">No leads found</h3>
                      <p className="text-sm">Try adjusting your filters or add a new lead.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-1 items-start">
                        <span className={cn("px-2 py-0.5 rounded text-xs font-bold w-12 text-center", qualityColors[lead.lead_quality || "Unrated"] || qualityColors["Unrated"])}>
                          {lead.score || 0}
                        </span>
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider">{lead.lead_quality || "Unrated"}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-white mb-0.5">{lead.business_name}</div>
                      <div className="text-xs text-slate-400">{lead.niche || "—"}</div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-2 items-start">
                        <span className={cn("px-2.5 py-0.5 rounded-md text-[10px] uppercase tracking-wider font-bold border", statusColors[lead.status] || statusColors["New"])}>
                          {lead.status}
                        </span>
                        <span className={cn("px-2.5 py-0.5 rounded-md text-[10px] uppercase tracking-wider font-bold border", priorityColors[lead.priority || "Normal"] || priorityColors["Normal"])}>
                          {lead.priority || "Normal"}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-xs text-slate-300 font-medium mb-1">{lead.website_status || "Unknown"}</div>
                      <div className="text-[10px] text-slate-500 line-clamp-1">{lead.website ? lead.website : "No URL"}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-300 max-w-[200px]">
                      {lead.follow_up_date ? (
                        <div className="flex flex-col">
                          <span className={cn("font-medium", isBefore(new Date(lead.follow_up_date), startOfDay(new Date())) ? "text-red-400" : isToday(new Date(lead.follow_up_date)) ? "text-orange-400" : "text-blue-400")}>
                            {format(new Date(lead.follow_up_date), "MMM d, yyyy")}
                          </span>
                          {lead.follow_up_note && <span className="text-xs text-slate-500 truncate mt-0.5">{lead.follow_up_note}</span>}
                        </div>
                      ) : <span className="text-slate-600">—</span>}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link to={`/leads/${lead.id}`} className="text-blue-500 hover:text-blue-400 font-medium transition-colors text-sm">View &rarr;</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
