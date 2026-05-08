import { useState, useEffect, FormEvent } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Lead, OutreachLog } from "@/types";
import { format } from "date-fns";
import { Mail, Phone, Globe, Instagram, MapPin, Building2, Send, Clock, Plus, Calendar, AlertCircle, RotateCw, CheckCircle2, XCircle } from "lucide-react";
import { statusColors, priorityColors, qualityColors, cn } from "@/lib/utils";
import { calculateLeadScore } from "@/lib/scoring";

export function LeadDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lead, setLead] = useState<Lead | null>(null);
  const [logs, setLogs] = useState<OutreachLog[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [newLog, setNewLog] = useState({ channel: "Email", message: "", status: "Sent", follow_up_date: "" });
  const [logError, setLogError] = useState("");
  
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Lead>>({});
  const [recalculating, setRecalculating] = useState(false);

  useEffect(() => {
    fetchLeadDetails();
  }, [id]);

  async function fetchLeadDetails() {
    try {
      const { data: leadData, error: leadError } = await supabase.from("leads").select("*").eq("id", id).single();
      if (leadError) throw leadError;
      setLead(leadData);
      setEditForm(leadData);

      const { data: logsData, error: logsError } = await supabase.from("outreach_logs").select("*").eq("lead_id", id).order("sent_at", { ascending: false });
      if (logsError) throw logsError;
      setLogs(logsData || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  const handleUpdateStatus = async (status: string) => {
    if (!lead) return;
    try {
      await supabase.from("leads").update({ status }).eq("id", lead.id);
      setLead({ ...lead, status: status as any });
      setEditForm(prev => ({ ...prev, status: status as any }));
    } catch (err) {
      console.error(err);
    }
  }

  const handleUpdatePriority = async (priority: string) => {
    if (!lead) return;
    try {
      await supabase.from("leads").update({ priority }).eq("id", lead.id);
      setLead({ ...lead, priority: priority as any });
      setEditForm(prev => ({ ...prev, priority: priority as any }));
    } catch (err) {
      console.error(err);
    }
  }

  const handleUpdateWebsiteStatus = async (website_status: string) => {
    if (!lead) return;
    try {
      const { getScoringSettings } = await import("@/lib/scoring");
      const scoringSettings = await getScoringSettings();
      const scoring = calculateLeadScore({ ...lead, website_status: website_status as any }, scoringSettings);
      await supabase.from("leads").update({ 
        website_status, 
        score: scoring.score,
        score_reason: scoring.score_reason,
        lead_quality: scoring.lead_quality,
        priority: scoring.priority
      }).eq("id", lead.id);
      setLead({ ...lead, website_status: website_status as any, ...scoring });
      setEditForm(prev => ({ ...prev, website_status: website_status as any }));
    } catch (err) {
      console.error(err);
    }
  }

  const handleRecalculate = async () => {
    if (!lead) return;
    setRecalculating(true);
    try {
      const { getScoringSettings } = await import("@/lib/scoring");
      const scoringSettings = await getScoringSettings();
      const scoring = calculateLeadScore(lead, scoringSettings);
      await supabase.from("leads").update({
        score: scoring.score,
        score_reason: scoring.score_reason,
        lead_quality: scoring.lead_quality,
        priority: scoring.priority,
        has_website: scoring.has_website,
        has_email: scoring.has_email,
        has_phone: scoring.has_phone,
        has_instagram: scoring.has_instagram,
        website_status: scoring.website_status,
      }).eq("id", lead.id);
      setLead({ ...lead, ...scoring });
    } catch(err) {
      console.error(err);
    } finally {
      setRecalculating(false);
    }
  }

  const handleSaveEdits = async () => {
    if (!lead) return;
    try {
      const { getScoringSettings } = await import("@/lib/scoring");
      const scoringSettings = await getScoringSettings();
      // recalculate in case any fields changed
      const mergedLead = { 
        ...lead, 
        notes: editForm.notes || null,
        email: editForm.email || null,
        phone: editForm.phone || null,
        website: editForm.website || null,
        instagram: editForm.instagram || null,
        niche: editForm.niche || null
      };
      
      const scoring = calculateLeadScore(mergedLead, scoringSettings);

      const { error } = await supabase.from("leads").update({
        follow_up_date: editForm.follow_up_date || null,
        follow_up_note: editForm.follow_up_note || null,
        notes: mergedLead.notes,
        email: mergedLead.email,
        phone: mergedLead.phone,
        website: mergedLead.website,
        instagram: mergedLead.instagram,
        niche: mergedLead.niche,
        score: scoring.score,
        score_reason: scoring.score_reason,
        lead_quality: scoring.lead_quality,
        priority: scoring.priority,
        has_website: scoring.has_website,
        has_email: scoring.has_email,
        has_phone: scoring.has_phone,
        has_instagram: scoring.has_instagram
      }).eq("id", lead.id);
      if (error) throw error;
      setLead({
        ...lead,
        follow_up_date: editForm.follow_up_date,
        follow_up_note: editForm.follow_up_note,
        notes: mergedLead.notes,
        email: mergedLead.email || "",
        phone: mergedLead.phone || "",
        website: mergedLead.website || "",
        instagram: mergedLead.instagram || "",
        niche: mergedLead.niche || "",
        ...scoring
      });
      setIsEditing(false);
    } catch (err) {
      console.error(err);
    }
  }

  const handleAddLog = async (e: FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    try {
      const logData = {
        lead_id: lead.id,
        channel: newLog.channel,
        message: newLog.message,
        status: newLog.status,
        follow_up_date: newLog.follow_up_date ? new Date(newLog.follow_up_date).toISOString() : null,
      };

      const { data, error } = await supabase.from("outreach_logs").insert([logData]).select();
      if (error) throw error;
      
      if (data) setLogs([data[0], ...logs]);

      let newLeadStatus = lead.status;
      if (newLog.status === "Interested" || newLog.status === "Booked Call") newLeadStatus = "Interested";
      else if (newLog.status === "Not Interested") newLeadStatus = "Not Interested";
      else if (newLog.status === "Closed") newLeadStatus = "Closed";
      else if (lead.status === "New") newLeadStatus = "Contacted";
      else if (lead.status === "Contacted") newLeadStatus = "Followed Up";

      const updates: Partial<Lead> = {
        last_contacted_at: new Date().toISOString(),
        status: newLeadStatus,
      };

      if (['Replied', 'Interested', 'Booked Call', 'Closed'].includes(newLog.status || '')) {
         updates.notes = (lead.notes ? lead.notes + '\n\n' : '') + `[Outreach: ${newLog.status}] ${newLog.message}`;
      }

      if (newLog.follow_up_date) {
        updates.follow_up_date = new Date(newLog.follow_up_date).toISOString();
      }
      updates.follow_up_note = newLog.message;

      const { getScoringSettings } = await import("@/lib/scoring");
      const scoringSettings = await getScoringSettings();
      const scoring = calculateLeadScore({ ...lead, ...updates }, scoringSettings);
      
      const finalUpdates = { ...updates, ...scoring };

      await supabase.from("leads").update(finalUpdates).eq("id", lead.id);
      setLead(prev => prev ? { ...prev, ...finalUpdates } : null);
      setEditForm(prev => ({ ...prev, ...finalUpdates }));

      setNewLog({ channel: "Email", message: "", status: "Sent", follow_up_date: "" });
    } catch (err) {
      console.error(err);
      setLogError("Failed to add log");
      setTimeout(() => setLogError(""), 3000);
    }
  }

  if (loading) return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-start mb-8 animate-pulse">
        <div className="space-y-3">
          <div className="h-8 w-64 bg-slate-800 rounded"></div>
          <div className="h-4 w-48 bg-slate-800 rounded"></div>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-xl animate-pulse h-96"></div>
        <div className="md:col-span-2 space-y-6">
          <div className="glass-panel p-6 rounded-xl animate-pulse h-64"></div>
          <div className="glass-panel p-6 rounded-xl animate-pulse h-64"></div>
        </div>
      </div>
    </div>
  );
  
  if (!lead) return (
    <div className="glass-panel p-16 rounded-xl text-center text-slate-400">
      <h2 className="text-xl font-medium text-white mb-2">Lead not found</h2>
      <p>The lead you are looking for does not exist or has been deleted.</p>
      <button onClick={() => navigate("/leads")} className="primary-btn mt-6">Back to Leads</button>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2 flex items-center gap-3">
            {lead.business_name}
          </h1>
          <div className="flex items-center gap-4 text-slate-400 text-sm">
            <span className="flex items-center gap-1.5"><Building2 className="w-4 h-4" /> {lead.niche || "No Niche"}</span>
            <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {lead.location || "No Location"}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={handleRecalculate}
            disabled={recalculating}
            className="secondary-btn flex items-center justify-center gap-2"
          >
            <RotateCw className={cn("w-4 h-4", recalculating && "animate-spin")} />
            {recalculating ? "Recalculating..." : "Recalculate This Lead"}
          </button>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400 font-medium">Priority:</span>
            <select 
              value={lead.priority || "Normal"} 
              onChange={(e) => handleUpdatePriority(e.target.value)}
              className={cn("input-field bg-[#050510] font-medium appearance-none cursor-pointer border rounded-lg px-3 py-1.5 text-sm", priorityColors[lead.priority || "Normal"] || priorityColors["Normal"])}
            >
              <option value="Low">Low</option>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Hot">Hot</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400 font-medium">Status:</span>
            <select 
              value={lead.status} 
              onChange={(e) => handleUpdateStatus(e.target.value)}
              className={cn("input-field bg-[#050510] font-medium appearance-none cursor-pointer border rounded-lg px-3 py-1.5 text-sm", statusColors[lead.status] || statusColors["New"])}
            >
              <option value="New">New</option>
              <option value="Contacted">Contacted</option>
              <option value="Followed Up">Followed Up</option>
              <option value="Interested">Interested</option>
              <option value="Not Interested">Not Interested</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scoring Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-xl md:col-span-1 bg-[#0A0D16]">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4 border-b border-border pb-3">Lead Score</h2>
          <div className="flex items-center gap-4 mb-4">
            <div className={cn("w-20 h-20 rounded-full border-4 flex items-center justify-center text-3xl font-bold bg-[#050510]", 
               lead.lead_quality === 'Hot' ? 'border-red-500/50 text-red-500' :
               lead.lead_quality === 'Warm' ? 'border-orange-500/50 text-orange-400' :
               lead.lead_quality === 'Cold' ? 'border-blue-500/50 text-blue-400' :
               lead.lead_quality === 'Weak' ? 'border-slate-500/50 text-slate-400' :
               'border-slate-700 text-slate-500'
            )}>
              {lead.score || 0}
            </div>
            <div>
              <div className={cn("text-lg font-bold mb-1", 
                 lead.lead_quality === 'Hot' ? 'text-red-500' :
                 lead.lead_quality === 'Warm' ? 'text-orange-400' :
                 lead.lead_quality === 'Cold' ? 'text-blue-400' :
                 lead.lead_quality === 'Weak' ? 'text-slate-400' :
                 'text-slate-500'
              )}>
                {lead.lead_quality || "Unrated"}
              </div>
              <div className="text-xs text-slate-400 flex flex-col gap-1">
                <span>Score: {lead.score || 0}/100</span>
              </div>
            </div>
          </div>
          <div className="bg-[#050510] border border-border p-3 rounded-lg text-xs text-slate-400 leading-relaxed italic">
            "{lead.score_reason || "Score has not been calculated yet."}"
          </div>
        </div>

        <div className="glass-panel p-6 rounded-xl md:col-span-2 bg-[#0A0D16]">
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4 border-b border-border pb-3">Lead Insights</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <div>
              <h3 className="text-white text-sm font-medium mb-3">Contact Completeness</h3>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400 flex items-center gap-2"><Mail className="w-4 h-4 text-slate-500" /> Email</span>
                  {lead.has_email ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400 flex items-center gap-2"><Phone className="w-4 h-4 text-slate-500" /> Phone</span>
                  {lead.has_phone ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400 flex items-center gap-2"><Instagram className="w-4 h-4 text-slate-500" /> Instagram</span>
                  {lead.has_instagram ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400 flex items-center gap-2"><Globe className="w-4 h-4 text-slate-500" /> Website</span>
                  {lead.has_website ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
                </div>
              </div>
            </div>
            
            <div>
              <h3 className="text-white text-sm font-medium mb-3">Website Status</h3>
              <select 
                value={lead.website_status || "Unknown"}
                onChange={(e) => handleUpdateWebsiteStatus(e.target.value)}
                className="input-field w-full text-sm bg-[#050510]"
              >
                <option value="Has Website">Has Website</option>
                <option value="No Website">No Website</option>
                <option value="Broken Website">Broken Website</option>
                <option value="Outdated Website">Outdated Website</option>
                <option value="Unknown">Unknown</option>
              </select>
              <div className="mt-4 pt-4 border-t border-border">
                <div className="text-xs text-slate-500 mb-1">Source URL</div>
                {lead.website ? (
                  <a href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline text-sm block truncate">
                    {lead.website}
                  </a>
                ) : (
                  <span className="text-sm text-slate-600 italic">No website provided</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel p-6 rounded-xl md:col-span-1 space-y-6 h-fit bg-[#0A0D16]">
          <div className="flex justify-between items-center border-b border-border pb-4 w-full">
            <h2 className="text-lg font-semibold flex items-center gap-2">Lead Info</h2>
            {!isEditing && <button onClick={() => setIsEditing(true)} className="text-blue-400 text-sm hover:underline">Edit</button>}
          </div>

          <div className="space-y-5 text-sm">
            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-1">Email</label>
                  <input 
                    type="email" 
                    className="input-field w-full text-sm bg-[#050510]" 
                    value={editForm.email || ""}
                    onChange={e => setEditForm({...editForm, email: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-1">Phone</label>
                  <input 
                    type="tel" 
                    className="input-field w-full text-sm bg-[#050510]" 
                    value={editForm.phone || ""}
                    onChange={e => setEditForm({...editForm, phone: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-1">Website</label>
                  <input 
                    type="url" 
                    className="input-field w-full text-sm bg-[#050510]" 
                    value={editForm.website || ""}
                    onChange={e => setEditForm({...editForm, website: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-1">Instagram (@username)</label>
                  <input 
                    type="text" 
                    className="input-field w-full text-sm bg-[#050510]" 
                    value={editForm.instagram || ""}
                    onChange={e => setEditForm({...editForm, instagram: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-medium block mb-1">Niche</label>
                  <input 
                    type="text" 
                    className="input-field w-full text-sm bg-[#050510]" 
                    value={editForm.niche || ""}
                    onChange={e => setEditForm({...editForm, niche: e.target.value})}
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex gap-3 items-start p-3 rounded-lg hover:bg-white/[0.02] transition-colors border border-transparent hover:border-border/50">
                  <Mail className="w-5 h-5 text-slate-500 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">Email</span>
                    {lead.email ? <a href={`mailto:${lead.email}`} className="text-blue-400 hover:underline">{lead.email}</a> : <span className="text-slate-600">—</span>}
                  </div>
                </div>
                <div className="flex gap-3 items-start p-3 rounded-lg hover:bg-white/[0.02] transition-colors border border-transparent hover:border-border/50">
                  <Phone className="w-5 h-5 text-slate-500 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">Phone</span>
                    {lead.phone ? <span className="text-slate-300">{lead.phone}</span> : <span className="text-slate-600">—</span>}
                  </div>
                </div>
                <div className="flex gap-3 items-start p-3 rounded-lg hover:bg-white/[0.02] transition-colors border border-transparent hover:border-border/50">
                  <Globe className="w-5 h-5 text-slate-500 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">Website</span>
                    {lead.website ? <a href={lead.website} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline break-all">{lead.website}</a> : <span className="text-slate-600">—</span>}
                  </div>
                </div>
                <div className="flex gap-3 items-start p-3 rounded-lg hover:bg-white/[0.02] transition-colors border border-transparent hover:border-border/50">
                  <Instagram className="w-5 h-5 text-slate-500 mt-0.5" />
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">Instagram</span>
                    {lead.instagram ? <a href={`https://instagram.com/${lead.instagram.replace('@','')}`} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">{lead.instagram}</a> : <span className="text-slate-600">—</span>}
                  </div>
                </div>
              </>
            )}
            
            <div className="border-t border-border pt-4 space-y-4">
              {isEditing ? (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs text-slate-400 font-medium block mb-1">Follow-up Date</label>
                    <input 
                      type="date" 
                      className="input-field w-full text-sm bg-[#050510]" 
                      value={editForm.follow_up_date ? new Date(editForm.follow_up_date).toISOString().split('T')[0] : ""}
                      onChange={e => setEditForm({...editForm, follow_up_date: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium block mb-1">Follow-up Note</label>
                    <textarea 
                      className="input-field w-full text-sm bg-[#050510] resize-none" 
                      rows={2}
                      value={editForm.follow_up_note || ""}
                      onChange={e => setEditForm({...editForm, follow_up_note: e.target.value})}
                    ></textarea>
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-medium block mb-1">Lead Notes</label>
                    <textarea 
                      className="input-field w-full text-sm bg-[#050510] resize-none" 
                      rows={3}
                      value={editForm.notes || ""}
                      onChange={e => setEditForm({...editForm, notes: e.target.value})}
                    ></textarea>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleSaveEdits} className="primary-btn flex-1 text-sm py-1.5">Save</button>
                    <button onClick={() => {setIsEditing(false); setEditForm(lead);}} className="secondary-btn flex-1 text-sm py-1.5">Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex gap-3 items-start p-3 rounded-lg hover:bg-white/[0.02] transition-colors border border-transparent hover:border-border/50">
                    <Calendar className="w-5 h-5 text-slate-500 mt-0.5" />
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">Next Follow-up</span>
                      {lead.follow_up_date ? (
                        <div className="text-slate-300">
                          {format(new Date(lead.follow_up_date), "MMM d, yyyy")}
                          {lead.follow_up_note && <p className="text-slate-400 mt-1 text-xs">{lead.follow_up_note}</p>}
                        </div>
                      ) : <span className="text-slate-600">—</span>}
                    </div>
                  </div>
                  <div className="flex gap-3 items-start p-3 rounded-lg hover:bg-white/[0.02] transition-colors border border-transparent hover:border-border/50">
                    <AlertCircle className="w-5 h-5 text-slate-500 mt-0.5" />
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">Last Contacted</span>
                      {lead.last_contacted_at ? <span className="text-slate-300">{format(new Date(lead.last_contacted_at), "MMM d, yyyy h:mm a")}</span> : <span className="text-slate-600">—</span>}
                    </div>
                  </div>
                  <div className="p-3 bg-[#050510] rounded-lg border border-border">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Internal Notes</span>
                    <p className="text-slate-300 whitespace-pre-wrap leading-relaxed">{lead.notes || <span className="text-slate-600 italic">No notes provided</span>}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="glass-panel p-6 sm:p-8 rounded-xl border-blue-500/20 shadow-[0_4px_20px_rgba(37,99,235,0.05)]">
            <h2 className="text-lg font-semibold mb-6 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2"><Plus className="w-5 h-5 text-blue-500" /> Log Outreach Activity</span>
              {logError && <span className="text-sm text-red-500">{logError}</span>}
            </h2>
            <form onSubmit={handleAddLog} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block font-medium">Channel</label>
                  <select value={newLog.channel} onChange={e => setNewLog({...newLog, channel: e.target.value})} className="input-field w-full text-sm appearance-none bg-[#050510]">
                    <option>Email</option><option>Instagram</option><option>WhatsApp</option><option>Phone</option><option>Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block font-medium">Outcome / Status</label>
                  <select value={newLog.status} onChange={e => setNewLog({...newLog, status: e.target.value})} className="input-field w-full text-sm appearance-none bg-[#050510]">
                    <option value="Sent">Sent</option>
                    <option value="Replied">Replied</option>
                    <option value="No Response">No Response</option>
                    <option value="Interested">Interested</option>
                    <option value="Not Interested">Not Interested</option>
                    <option value="Booked Call">Booked Call</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block font-medium">Message Snippet / Notes</label>
                <textarea required value={newLog.message} onChange={e => setNewLog({...newLog, message: e.target.value})} className="input-field w-full text-sm resize-none bg-[#050510]" rows={3} placeholder="What was sent or discussed?"></textarea>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1.5 block font-medium">Set Next Follow-up Date (Optional)</label>
                <input type="date" value={newLog.follow_up_date} onChange={e => setNewLog({...newLog, follow_up_date: e.target.value})} className="input-field w-full text-sm sm:w-1/2 bg-[#050510]" />
              </div>
              <div className="flex justify-end pt-2">
                <button type="submit" className="primary-btn text-sm py-2 px-6">Save Log</button>
              </div>
            </form>
          </div>

          <div className="glass-panel p-6 sm:p-8 rounded-xl">
            <h2 className="text-lg font-semibold mb-6 flex items-center gap-2">
              <Clock className="w-5 h-5 text-slate-400" /> Outreach History
            </h2>
            {logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-slate-400 border border-dashed border-border rounded-lg">
                <Send className="w-8 h-8 text-slate-600 mb-3" />
                <p>No outreach logged yet.</p>
                <p className="text-sm mt-1">Use the form above to record your first contact.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {logs.map((log) => (
                  <div key={log.id} className="relative pl-6">
                    <div className="absolute left-0 top-2 w-2 h-2 rounded-full bg-blue-500 ring-4 ring-blue-500/20" />
                    <div className="absolute left-1 top-4 bottom-[-1.5rem] w-px bg-border last:hidden" />
                    <div className="glass-panel p-4 rounded-lg bg-[#0A0D16] border-border/50 hover:bg-[#0D1220] transition-colors">
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-semibold text-sm text-white flex items-center gap-2">
                          {log.channel}
                        </span>
                        <div className="text-right">
                          <span className="text-xs text-slate-500 font-mono block">{format(new Date(log.sent_at), "MMM d, yyyy h:mm a")}</span>
                          {log.follow_up_date && (
                             <span className="text-[10px] text-blue-400 mt-1 block">
                               Follow-up set: {format(new Date(log.follow_up_date), "MMM d, yyyy")}
                             </span>
                          )}
                        </div>
                      </div>
                      <span className={cn("inline-block mb-3 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded border border-border", 
                        log.status.toLowerCase().includes('replied') || log.status.toLowerCase().includes('interested') || log.status.toLowerCase().includes('booked') ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
                        log.status.toLowerCase().includes('not') ? 'bg-red-500/10 text-red-400 border-red-500/20' : 
                        'bg-[#1F2937] text-slate-300'
                      )}>
                        {log.status}
                      </span>
                      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{log.message}</p>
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
