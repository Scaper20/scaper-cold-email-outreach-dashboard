import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Lead, OutreachLog } from "@/types";
import { format, isToday, isBefore, startOfDay } from "date-fns";
import { Users, UserPlus, Inbox, Send, CalendarCheck, CheckCircle2, ChevronRight, AlertCircle, Building2 } from "lucide-react";
import { statusColors, priorityColors, qualityColors, cn } from "@/lib/utils";

export function Dashboard() {
  const [stats, setStats] = useState({
    total: 0,
    new: 0,
    contacted: 0,
    interested: 0,
    closed: 0,
    dueToday: 0,
    overdue: 0,
    hot: 0,
    warm: 0,
    weak: 0,
    avgScore: 0,
    missingEmail: 0,
    missingPhone: 0,
    noWebsite: 0
  });
  const [topLeads, setTopLeads] = useState<Lead[]>([]);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [todaysFollowUps, setTodaysFollowUps] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const { data: leads, error: leadsError } = await supabase.from("leads").select("*").order("score", { ascending: false });
      if (!leadsError && leads) {
        
        const topScoring = [...leads].filter(l => (l.score || 0) > 0).sort((a, b) => {
          // 1. No website (priority 1)
          const aNoWeb = (!a.has_website || a.website_status === "No Website") ? 1 : 0;
          const bNoWeb = (!b.has_website || b.website_status === "No Website") ? 1 : 0;
          if (aNoWeb !== bNoWeb) return bNoWeb - aNoWeb;
          
          // 2. High score
          if ((b.score || 0) !== (a.score || 0)) return (b.score || 0) - (a.score || 0);
          
          // 3. Has email or phone
          const aContact = (a.has_email || a.has_phone) ? 1 : 0;
          const bContact = (b.has_email || b.has_phone) ? 1 : 0;
          if (aContact !== bContact) return bContact - aContact;

          return 0;
        }).slice(0, 5);
        
        setTopLeads(topScoring);
        
        let dueToday = 0;
        let overdue = 0;
        let hot = 0;
        let warm = 0;
        let weak = 0;
        let totalScore = 0;
        let missingEmail = 0;
        let missingPhone = 0;
        let noWebsite = 0;
        let todays: Lead[] = [];

        leads.forEach(l => {
          if (l.lead_quality === "Hot") hot++;
          if (l.lead_quality === "Warm") warm++;
          if (l.lead_quality === "Weak") weak++;
          
          totalScore += (l.score || 0);
          
          if (!l.has_email) missingEmail++;
          if (!l.has_phone) missingPhone++;
          if (!l.has_website || l.website_status === "No Website") noWebsite++;

          if (l.follow_up_date) {
            const date = new Date(l.follow_up_date);
            if (isToday(date)) {
              dueToday++;
              todays.push(l);
            } else if (isBefore(date, startOfDay(new Date()))) overdue++;
          }
        });

        setTodaysFollowUps(todays);
        
        setStats({
          total: leads.length,
          new: leads.filter(l => l.status === "New").length,
          contacted: leads.filter(l => l.status === "Contacted").length,
          interested: leads.filter(l => l.status === "Interested").length,
          closed: leads.filter(l => l.status === "Closed").length,
          dueToday,
          overdue,
          hot,
          warm,
          weak,
          avgScore: leads.length > 0 ? Math.round(totalScore / leads.length) : 0,
          missingEmail,
          missingPhone,
          noWebsite
        });
      }

      const { data: logs, error: logsError } = await supabase
        .from("outreach_logs")
        .select(`*, leads(business_name)`)
        .order("sent_at", { ascending: false })
        .limit(5);
      if (!logsError && logs) {
        setRecentLogs(logs);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const handleMarkFollowedUp = async (leadId: string) => {
    try {
      const now = new Date().toISOString();
      await supabase.from("outreach_logs").insert([{
        lead_id: leadId,
        channel: "Other",
        status: "Followed Up",
        message: "Marked as followed up manually from Dashboard",
      }]);

      await supabase.from("leads").update({
        status: "Followed Up",
        last_contacted_at: now,
        follow_up_date: null,
      }).eq("id", leadId);

      fetchData();
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end mb-2">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-1">Dashboard</h1>
          <p className="text-slate-400 text-sm">Welcome back. Here's what's happening with your pipeline.</p>
        </div>
      </div>
      
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[1,2,3,4,5,6,7,8].map(i => (
            <div key={i} className="glass-panel p-6 rounded-xl animate-pulse h-28" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          {[
            { label: "Total Leads", value: stats.total, color: "text-white" },
            { label: "Hot Leads", value: stats.hot, color: "text-red-500 font-bold" },
            { label: "Warm Leads", value: stats.warm, color: "text-orange-400" },
            { label: "Weak Leads", value: stats.weak, color: "text-slate-500" },
            { label: "Average Score", value: stats.avgScore, color: "text-blue-400" },
            { label: "Missing Email", value: stats.missingEmail, color: "text-amber-400" },
            { label: "Missing Phone", value: stats.missingPhone, color: "text-amber-400" },
            { label: "No Website", value: stats.noWebsite, color: "text-amber-400" },
          ].map((stat, i) => (
            <div key={i} className="glass-panel p-5 rounded-xl flex flex-col justify-center transition-transform hover:-translate-y-1 hover:shadow-[0_8px_30px_rgba(37,99,235,0.15)] bg-[#0A0D16]">
              <h3 className="text-xs uppercase font-bold tracking-wider text-slate-500 mb-2">{stat.label}</h3>
              <p className={cn("text-3xl font-light tracking-tight", stat.color)}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Top Priority Leads */}
        <div className="glass-panel p-6 rounded-xl flex flex-col h-[400px] lg:col-span-2">
          <div className="flex justify-between items-center mb-4 border-b border-border pb-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500" /> Top Website Opportunity Leads
            </h2>
            <Link to="/leads?sort=score" className="text-sm text-blue-500 hover:text-blue-400 font-medium transition-colors">View all scored leads &rarr;</Link>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            {loading ? (
                <div className="text-slate-500 text-sm py-4 animate-pulse">Scoring leads...</div>
            ) : topLeads.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <CheckCircle2 className="w-10 h-10 mb-4 text-slate-500 opacity-50" />
                <p className="text-sm font-medium text-slate-300">No scored leads found</p>
                <p className="text-xs mt-1 text-center">Score leads to see top priorities here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topLeads.map(lead => (
                  <div key={lead.id} className="bg-[#050510] relative p-4 rounded-lg border border-border flex flex-col group overflow-hidden">
                    <div className={cn("absolute top-0 right-0 w-16 h-16 blur-[40px] opacity-20 -z-0 pointer-events-none",
                       lead.lead_quality === 'Hot' ? 'bg-red-500' :
                       lead.lead_quality === 'Warm' ? 'bg-orange-500' : 'bg-transparent'
                    )}/>
                    <div className="flex justify-between items-start mb-2 relative z-10">
                      <div>
                        <Link to={`/leads/${lead.id}`} className="font-semibold text-white hover:text-blue-400 transition-colors line-clamp-1">{lead.business_name}</Link>
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <Building2 className="w-3 h-3" /> {lead.niche || "General"}
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className={cn("px-2 py-0.5 rounded text-xs font-bold w-10 text-center", qualityColors[lead.lead_quality || "Unrated"] || qualityColors["Unrated"])}>
                          {lead.score || 0}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 mt-auto pt-4 relative z-10">
                       <span className="text-xs text-slate-400">
                         Email: {lead.has_email ? <span className="text-emerald-400 font-medium tracking-wide">Yes</span> : <span className="text-slate-600">No</span>}
                       </span>
                       <span className="text-xs text-slate-400">
                         Phone: {lead.has_phone ? <span className="text-emerald-400 font-medium tracking-wide">Yes</span> : <span className="text-slate-600">No</span>}
                       </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Today's Follow-ups */}
        <div className="glass-panel p-6 rounded-xl flex flex-col h-[400px] lg:col-span-2">
          <div className="flex justify-between items-center mb-4 border-b border-border pb-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-orange-400" /> Today's Follow-ups
            </h2>
            <Link to="/follow-ups" className="text-sm text-blue-500 hover:text-blue-400 font-medium transition-colors">See all follow-ups &rarr;</Link>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            {loading ? (
                <div className="text-slate-500 text-sm py-4 animate-pulse">Loading follow-ups...</div>
            ) : todaysFollowUps.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <CheckCircle2 className="w-10 h-10 mb-4 text-emerald-500 opacity-50" />
                <p className="text-sm font-medium text-slate-300">You're all caught up!</p>
                <p className="text-xs mt-1">No follow-ups due today.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {todaysFollowUps.map(lead => (
                  <div key={lead.id} className="bg-[#050510] p-4 rounded-lg border border-border flex flex-col">
                    <div className="flex justify-between items-start mb-2">
                      <Link to={`/leads/${lead.id}`} className="font-semibold text-white hover:text-blue-400 transition-colors line-clamp-1">{lead.business_name}</Link>
                      <span className={cn("text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded border whitespace-nowrap", priorityColors[lead.priority || "Normal"])}>
                        {lead.priority || "Normal"}
                      </span>
                    </div>
                    {lead.follow_up_note && <p className="text-xs text-slate-400 line-clamp-2 mb-3 leading-relaxed flex-1">{lead.follow_up_note}</p>}
                    <button onClick={() => handleMarkFollowedUp(lead.id)} className="w-full mt-auto bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 rounded text-xs font-bold transition-colors">
                      Mark Complete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Outreach */}
        <div className="glass-panel p-6 rounded-xl flex flex-col h-[400px]">
          <div className="flex justify-between items-center mb-4 border-b border-border pb-4">
             <h2 className="text-lg font-bold flex items-center gap-2">
              <Send className="w-5 h-5 text-blue-500" /> Recent Outreach
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
             {loading ? (
               <div className="text-slate-500 text-sm py-4 animate-pulse">Loading outreach...</div>
            ) : recentLogs.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <Inbox className="w-10 h-10 mb-4 text-slate-500 opacity-50" />
                <p className="text-sm">No outreach activity yet</p>
              </div>
            ) : (
              <div className="space-y-5 pt-2">
                {recentLogs.map(log => (
                  <div key={log.id} className="relative pl-6">
                    <div className="absolute left-0 top-1.5 w-2 h-2 rounded-full bg-blue-500 ring-4 ring-blue-500/20" />
                    <div className="absolute left-1 top-4 bottom-[-1.5rem] w-px bg-border last:hidden" />
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-semibold text-sm text-white line-clamp-1">
                        {log.leads?.business_name || "Unknown Lead"}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium mb-1.5 flex justify-between">
                      <div>
                        <span className="text-slate-400">{log.channel}</span> 
                        <span className="text-slate-600 mx-1">•</span> 
                        <span className={
                          log.status.toLowerCase().includes('replied') || log.status.toLowerCase().includes('interested') || log.status.toLowerCase().includes('booked') ? 'text-emerald-400' : 
                          log.status.toLowerCase().includes('not') || log.status.toLowerCase().includes('bounce') ? 'text-red-400' : 
                          'text-blue-400'
                        }>{log.status}</span>
                      </div>
                      <span className="text-slate-500 font-mono">{format(new Date(log.sent_at), "MMM d")}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
