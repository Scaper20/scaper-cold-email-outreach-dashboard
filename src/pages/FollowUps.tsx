import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Lead } from "@/types";
import { format, isBefore, isToday, startOfDay, isAfter } from "date-fns";
import { Calendar, Building2, Mail, Phone, CheckCircle2, ChevronRight, InboxIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { statusColors, priorityColors, qualityColors, cn } from "@/lib/utils";

export function FollowUps() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchFollowUps();
  }, []);

  async function fetchFollowUps() {
    try {
      const { data, error } = await supabase
        .from("leads")
        .select("*")
        .not("follow_up_date", "is", null)
        .order("follow_up_date", { ascending: true });
        
      if (error) throw error;
      setLeads(data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  const handleMarkFollowedUp = async (leadId: string) => {
    try {
      const now = new Date().toISOString();
      const { error: logError } = await supabase.from("outreach_logs").insert([{
        lead_id: leadId,
        channel: "Other",
        status: "Followed Up",
        message: "Marked as followed up manually",
      }]);
      if (logError) throw logError;

      const { error: leadError } = await supabase.from("leads").update({
        status: "Followed Up",
        last_contacted_at: now,
        // optionally clear follow up date, but user might want to keep it or we clear it? 
        // Let's clear it since it was completed.
        follow_up_date: null,
        follow_up_note: null
      }).eq("id", leadId);
      if (leadError) throw leadError;

      // Optimistic update
      setLeads(leads.filter(l => l.id !== leadId));
    } catch (error) {
      console.error(error);
      alert("Failed to mark as followed up.");
    }
  }

  const sortedLeads = [...leads].sort((a, b) => {
    // 1. Highest Score
    if ((b.score || 0) !== (a.score || 0)) {
      return (b.score || 0) - (a.score || 0);
    }
    // 2. Hot Priority Check
    const priorityA = a.priority === "Hot" ? 1 : 0;
    const priorityB = b.priority === "Hot" ? 1 : 0;
    if (priorityA !== priorityB) {
      return priorityB - priorityA;
    }
    // 3. Date
    return new Date(a.follow_up_date!).getTime() - new Date(b.follow_up_date!).getTime();
  });

  const overdue = sortedLeads.filter(l => isBefore(new Date(l.follow_up_date!), startOfDay(new Date())));
  const today = sortedLeads.filter(l => isToday(new Date(l.follow_up_date!)));
  const upcoming = sortedLeads.filter(l => isAfter(new Date(l.follow_up_date!), new Date()) && !isToday(new Date(l.follow_up_date!)));

  if (loading) return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="h-10 w-48 bg-slate-800 animate-pulse rounded mb-8"></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1,2,3].map(i => <div key={i} className="glass-panel h-64 rounded-xl animate-pulse"></div>)}
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-10 animate-in fade-in slide-in-from-bottom-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Follow-ups</h1>
        <p className="text-slate-400 text-sm">Manage your manual outreach pipeline.</p>
      </div>

      {leads.length === 0 ? (
        <div className="glass-panel p-16 rounded-xl text-center text-slate-400">
          <div className="w-16 h-16 rounded-full bg-[#0A0D16] flex items-center justify-center mx-auto mb-4 border border-border">
            <InboxIcon className="w-8 h-8 text-blue-500/50" />
          </div>
          <h2 className="text-xl font-medium text-white mb-2">No follow-ups due</h2>
          <p>You have no scheduled follow-ups. Set dates on the lead details page.</p>
        </div>
      ) : (
        <div className="space-y-10">
          {overdue.length > 0 && (
            <FollowUpSection 
              title="Overdue" 
              leads={overdue} 
              onMark={handleMarkFollowedUp} 
              onView={(id) => navigate(`/leads/${id}`)}
              badgeClass="bg-red-500 text-white"
            />
          )}
          {today.length > 0 && (
            <FollowUpSection 
              title="Due Today" 
              leads={today} 
              onMark={handleMarkFollowedUp} 
              onView={(id) => navigate(`/leads/${id}`)}
              badgeClass="bg-orange-500 text-white"
            />
          )}
          {upcoming.length > 0 && (
            <FollowUpSection 
              title="Upcoming" 
              leads={upcoming} 
              onMark={handleMarkFollowedUp} 
              onView={(id) => navigate(`/leads/${id}`)}
              badgeClass="bg-blue-500 text-white"
            />
          )}
        </div>
      )}
    </div>
  );
}

function FollowUpSection({ title, leads, onMark, onView, badgeClass }: { title: string, leads: Lead[], onMark: (id: string) => void, onView: (id: string) => void, badgeClass: string }) {
  return (
    <section>
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-xl font-bold text-white tracking-tight">{title}</h2>
        <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", badgeClass)}>{leads.length}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
        {leads.map(lead => (
          <div key={lead.id} className="glass-panel p-5 rounded-xl border border-border/50 hover:border-border transition-all flex flex-col h-full bg-[#050510]">
            <div className="flex justify-between items-start mb-3 relative">
              <div className={cn("absolute -top-5 -right-5 w-16 h-16 blur-[32px] opacity-20 -z-0 pointer-events-none",
                 lead.lead_quality === 'Hot' ? 'bg-red-500' :
                 lead.lead_quality === 'Warm' ? 'bg-orange-500' : 'bg-transparent'
              )}/>
              <div className="relative z-10 w-full">
                <div className="flex justify-between items-start w-full">
                  <div>
                    <h3 className="font-semibold text-white tracking-tight line-clamp-1 pr-2">{lead.business_name}</h3>
                    <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 mt-1">
                      <Building2 className="w-3 h-3" /> {lead.niche || "No Niche"}
                    </span>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className={cn("px-2 py-0.5 rounded text-xs font-bold w-10 text-center border", qualityColors[lead.lead_quality || "Unrated"] || qualityColors["Unrated"])}>
                      {lead.score || 0}
                    </span>
                    <span className={cn("text-[8px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded border", priorityColors[lead.priority || "Normal"] || priorityColors["Normal"])}>
                      {lead.priority || "Normal"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="space-y-2 text-sm mb-4 flex-1">
              {lead.email && <div className="text-slate-400 flex items-center gap-2"><Mail className="w-3.5 h-3.5" /> <span className="line-clamp-1">{lead.email}</span></div>}
              {lead.phone && <div className="text-slate-400 flex items-center gap-2"><Phone className="w-3.5 h-3.5" /> {lead.phone}</div>}
              
              <div className="mt-4 pt-4 border-t border-border/50">
                <div className="flex items-center gap-2 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-400" /> 
                  <span className="text-xs font-medium text-blue-400">{format(new Date(lead.follow_up_date!), "MMM d, yyyy")}</span>
                </div>
                {lead.follow_up_note && <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed bg-[#0A0D16] p-2 rounded border border-border/30">{lead.follow_up_note}</p>}
              </div>
            </div>

            <div className="flex items-center gap-2 mt-auto pt-4">
              <button onClick={() => onMark(lead.id)} className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Done
              </button>
              <button onClick={() => onView(lead.id)} className="flex-1 bg-[#1F2937] hover:bg-slate-700 text-slate-200 py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5">
                View <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
