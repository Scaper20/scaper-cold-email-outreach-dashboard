import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Lead, EmailTemplate, Settings } from "@/types";
import { Copy, Mail, MessageSquareText, Calendar, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

export function GenerateMessage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const navigate = useNavigate();
  
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [generatedSubject, setGeneratedSubject] = useState("");
  const [generatedBody, setGeneratedBody] = useState("");

  const [copySuccess, setCopySuccess] = useState(false);
  const [emailError, setEmailError] = useState("");

  const [showLogForm, setShowLogForm] = useState(false);
  const [logFollowUpDate, setLogFollowUpDate] = useState("");
  const [logNote, setLogNote] = useState("");
  const [logSuccess, setLogSuccess] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from("leads").select("*").in("status", ["New", "Followed Up", "Contacted"]).order("created_at", { ascending: false }),
      supabase.from("email_templates").select("*").order("name"),
      supabase.from("settings").select("*").limit(1).single()
    ]).then(([lRes, tRes, sRes]) => {
      if (lRes.data) setLeads(lRes.data);
      if (tRes.data) setTemplates(tRes.data);
      if (sRes.data) setSettings(sRes.data);
    });
  }, []);

  const generateMessage = () => {
    if (!selectedLeadId || !selectedTemplateId) return;
    const lead = leads.find(l => l.id === selectedLeadId);
    const template = templates.find(t => t.id === selectedTemplateId);
    if (!lead || !template) return;

    const vars: Record<string, string> = {
      "{business_name}": lead.business_name || "",
      "{niche}": lead.niche || "",
      "{website}": lead.website || "",
      "{location}": lead.location || "",
      "{your_name}": settings?.user_name || "Me",
      "{agency_name}": settings?.agency_name || "Our Agency",
    };

    let subject = template.subject;
    let body = template.body;

    for (const [key, val] of Object.entries(vars)) {
      subject = subject.replaceAll(key, val);
      body = body.replaceAll(key, val);
    }

    setGeneratedSubject(subject);
    setGeneratedBody(body);
    setShowLogForm(false);
    setLogSuccess(false);
  };

  useEffect(() => {
    generateMessage();
  }, [selectedLeadId, selectedTemplateId]);

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedBody);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
    setShowLogForm(true);
  }

  const handleOpenEmail = () => {
    const lead = leads.find(l => l.id === selectedLeadId);
    if (!lead || !lead.email) {
      setEmailError("No email address for this lead");
      setTimeout(() => setEmailError(""), 3000);
      return;
    }
    const url = `https://mail.google.com/mail/u/0/?to=${encodeURIComponent(lead.email)}&su=${encodeURIComponent(generatedSubject)}&body=${encodeURIComponent(generatedBody)}&tf=cm`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setShowLogForm(true);
  }

  const handleLogOutreach = async () => {
    if (!selectedLeadId) return;
    try {
      const logData = {
        lead_id: selectedLeadId,
        channel: "Email",
        message: logNote ? `${generatedSubject}\n\nNote: ${logNote}` : generatedSubject,
        status: "Sent",
        follow_up_date: logFollowUpDate ? new Date(logFollowUpDate).toISOString() : null,
      };

      await supabase.from("outreach_logs").insert([logData]);

      const { getScoringSettings, calculateLeadScore } = await import("@/lib/scoring");
      const scoringSettings = await getScoringSettings();
      
      const { data: leadData } = await supabase.from("leads").select("*").eq("id", selectedLeadId).single();

      const updates: Partial<Lead> = {
        last_contacted_at: new Date().toISOString(),
        status: leadData && leadData.status === "New" ? "Contacted" : leadData.status
      };

      if (logFollowUpDate) {
        updates.follow_up_date = new Date(logFollowUpDate).toISOString();
      }
      if (logNote) {
        updates.follow_up_note = logNote;
        // In log outreach from here we just log "Sent", no automatic buying signal.
      }

      const mergedLead = { ...leadData, ...updates };
      const scoring = calculateLeadScore(mergedLead, scoringSettings);
      
      const finalUpdates = { ...updates, ...scoring };

      await supabase.from("leads").update(finalUpdates).eq("id", selectedLeadId);
      
      setLogSuccess(true);
      setTimeout(() => {
        navigate(`/leads/${selectedLeadId}`);
      }, 1500);

    } catch (error) {
      console.error(error);
      alert("Failed to log outreach.");
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Generate Message</h1>
        <p className="text-slate-400 text-sm">Select a lead and a template to create a personalized outreach message.</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-panel p-6 rounded-xl relative overflow-hidden group">
          <label className="text-sm font-medium text-slate-400 block mb-2">1. Select Target Lead</label>
          <select value={selectedLeadId} onChange={e => setSelectedLeadId(e.target.value)} className="input-field w-full cursor-pointer relative z-10 appearance-none bg-[#050510]">
            <option value="">-- Choose a Lead --</option>
            {leads.map(l => (
              <option key={l.id} value={l.id}>{l.business_name} {l.niche ? `(${l.niche})` : ""}</option>
            ))}
          </select>
        </div>
        <div className="glass-panel p-6 rounded-xl relative overflow-hidden group">
          <label className="text-sm font-medium text-slate-400 block mb-2">2. Select Script Template</label>
          <select value={selectedTemplateId} onChange={e => setSelectedTemplateId(e.target.value)} className="input-field w-full cursor-pointer relative z-10 appearance-none bg-[#050510]">
            <option value="">-- Choose a Template --</option>
            {templates.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
      </div>

      {(selectedLeadId && selectedTemplateId) ? (
        <div className="space-y-6">
          <div className="glass-panel p-6 md:p-8 rounded-xl space-y-6 animate-in fade-in slide-in-from-bottom-4 shadow-[0_8px_32px_rgba(37,99,235,0.1)] border-blue-500/30">
            <div>
              <label className="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-2 block flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Generated Subject
              </label>
              <div className="bg-[#050510] p-4 rounded-lg border border-border text-white text-lg">{generatedSubject}</div>
            </div>
            <div>
              <label className="text-[11px] text-slate-400 font-bold uppercase tracking-wider mb-2 block flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500" /> Generated Body
              </label>
              <div className="bg-[#050510] p-6 rounded-lg border border-border text-slate-300 font-mono text-sm leading-relaxed whitespace-pre-wrap min-h-[200px]">
                {generatedBody}
              </div>
            </div>
            
            <div className="flex flex-wrap items-center justify-end gap-4 pt-6 border-t border-border relative">
              {emailError && <span className="absolute left-0 text-red-400 text-sm">{emailError}</span>}
              <button onClick={handleCopy} className="secondary-btn inline-flex items-center gap-2">
                <Copy className="w-4 h-4"/> {copySuccess ? "Copied!" : "Copy Body"}
              </button>
              <button onClick={handleOpenEmail} className="primary-btn inline-flex items-center gap-2">
                <Mail className="w-4 h-4"/> Open in Gmail
              </button>
            </div>
          </div>

          {showLogForm && !logSuccess && (
            <div className="glass-panel p-6 rounded-xl animate-in fade-in slide-in-from-top-4 space-y-4 border-emerald-500/30">
              <h3 className="font-semibold text-lg flex items-center gap-2 text-white">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" /> Outreach Initiated!
              </h3>
              <p className="text-sm text-slate-400">Log this outreach to track it in your pipeline.</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block font-medium">Follow-up Date (Optional)</label>
                  <input type="date" value={logFollowUpDate} onChange={e => setLogFollowUpDate(e.target.value)} className="input-field w-full text-sm bg-[#050510]" />
                </div>
                <div>
                  <label className="text-xs text-slate-400 mb-1.5 block font-medium">Follow-up Note (Optional)</label>
                  <input type="text" value={logNote} onChange={e => setLogNote(e.target.value)} placeholder="Wait a few days, then..." className="input-field w-full text-sm bg-[#050510]" />
                </div>
              </div>
              
              <div className="flex justify-end pt-2">
                <button onClick={handleLogOutreach} className="primary-btn bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.2)]">
                  Log This Outreach
                </button>
              </div>
            </div>
          )}

          {logSuccess && (
            <div className="glass-panel p-6 rounded-xl animate-in fade-in zoom-in-95 text-center flex flex-col items-center justify-center border-emerald-500/50 bg-[#0A0D16]">
              <div className="w-12 h-12 bg-emerald-500/20 text-emerald-500 rounded-full flex items-center justify-center mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="font-medium text-emerald-50 text-lg">Outreach Logged Successfully</p>
              <p className="text-sm text-slate-400 mt-1">Redirecting to lead details...</p>
            </div>
          )}
        </div>
      ) : (
        <div className="glass-panel p-16 rounded-xl flex flex-col items-center justify-center text-slate-400 min-h-[300px] border-dashed bg-[#0A0D16]/50">
          <div className="w-16 h-16 rounded-full bg-[#050510] flex items-center justify-center mb-4 border border-border">
            <MessageSquareText className="w-8 h-8 text-blue-500/50" />
          </div>
          <p className="text-lg font-medium text-white mb-2">Ready to generate</p>
          <p className="text-sm max-w-sm text-center">Select a lead and a template from the dropdowns above to preview your personalized outreach message.</p>
        </div>
      )}
    </div>
  );
}
