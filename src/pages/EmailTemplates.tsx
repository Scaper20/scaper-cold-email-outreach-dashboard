import { useState, useEffect, FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { EmailTemplate } from "@/types";
import { Plus, LayoutTemplate, FileText } from "lucide-react";

export function EmailTemplates() {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  
  const [formData, setFormData] = useState({
    name: "", niche: "", subject: "", body: ""
  });

  useEffect(() => {
    fetchTemplates();
  }, []);

  async function fetchTemplates() {
    try {
      const { data, error } = await supabase.from("email_templates").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      setTemplates(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const { data, error } = await supabase.from("email_templates").insert([formData]).select();
      if (error) throw error;
      if (data) setTemplates([data[0], ...templates]);
      setFormData({ name: "", niche: "", subject: "", body: "" });
      setShowForm(false);
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to create template");
      setTimeout(() => setErrorMsg(""), 3000);
    }
  }

  const seedDefaultTemplates = async () => {
    const defaults = [
      { name: "Initial Outreach", niche: "Salons", subject: "Quick question about {business_name}", body: "Hi there,\n\nI noticed {business_name} doesn't have a modern website right now. As an agency ({agency_name}) specializing in Salons, we've helped many salons increase bookings by 30%.\n\n{your_name}" },
      { name: "Realtor Outreach", niche: "Real Estate Realtors", subject: "More listings for {business_name}?", body: "Hi,\n\nWe love what you're doing in {location}. We help realtors build premium landing pages.\n\n{your_name}" },
      { name: "Hotels Upgrade", niche: "Hotels", subject: "Upgrade {business_name} digital presence", body: "Hello,\n\nA hotel in {location} like {business_name} deserves a website that reflects its premium quality.\n\n{your_name}" },
      { name: "Landscaping Offer", niche: "Landscaping", subject: "More clients for {business_name}", body: "Hey,\n\nAre you looking for more landscaping jobs in {location}? A solid website helps.\n\n{your_name}" },
      { name: "Construction Pitch", niche: "Construction", subject: "Website for {business_name}", body: "Hi,\n\nConstruction companies need strong portfolios. We can help {business_name} showcase past projects better.\n\n{your_name}" },
      { name: "Plumbing Leads", niche: "Plumbing", subject: "More plumbing calls in {location}", body: "Hello,\n\nWe build websites that get local plumbing jobs for out clients. Let's chat about {business_name}.\n\n{your_name}" },
      { name: "HVAC Special", niche: "HVAC", subject: "Increase seasonal HVAC jobs", body: "Hi,\n\nDon't miss out on seasonal jobs in {location} because of an outdated website. Let's update {business_name}'s web presence!\n\n{your_name}" },
      { name: "Roofing Pitch", niche: "Roofing", subject: "Stand out as a Roofer in {location}", body: "Hey,\n\n{business_name} can stand out against competitors with a professional web design. Let us show you how.\n\n{your_name}" },
      { name: "Medspa Luxury", niche: "Medspas", subject: "Luxury website for {business_name}", body: "Hello,\n\nYour medspa needs a website as premium as your services. Let's elevate {business_name} in {location}.\n\n{your_name}" },
    ];
    
    setLoading(true);
    try {
      await supabase.from("email_templates").insert(defaults);
      fetchTemplates();
    } catch (err) {
      console.error(err);
      setErrorMsg("Failed to insert default templates.");
      setTimeout(() => setErrorMsg(""), 3000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Email Templates</h1>
          <p className="text-slate-400 text-sm">Create and manage your reusable outreach scripts.</p>
          {errorMsg && <p className="text-red-400 text-sm mt-2">{errorMsg}</p>}
        </div>
        <div className="flex gap-2">
          {templates.length === 0 && !loading && (
            <button onClick={seedDefaultTemplates} className="secondary-btn inline-flex items-center gap-2">
              <LayoutTemplate className="w-4 h-4" /> Add Defaults
            </button>
          )}
          <button onClick={() => setShowForm(!showForm)} className="primary-btn inline-flex items-center gap-2">
            {showForm ? "Cancel" : <><Plus className="w-4 h-4"/> New Template</>}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="glass-panel p-6 rounded-xl space-y-4 mb-8 border-blue-500/30 shadow-[0_8px_32px_rgba(37,99,235,0.1)] animate-in fade-in slide-in-from-top-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-400 block mb-1">Template Name</label>
              <input required type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="input-field w-full" placeholder="e.g. Salon Initial Outreach" />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-400 block mb-1">Niche</label>
              <input type="text" value={formData.niche} onChange={e => setFormData({...formData, niche: e.target.value})} className="input-field w-full" placeholder="e.g. Salons" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-400 block mb-1">Subject Line</label>
            <input required type="text" value={formData.subject} onChange={e => setFormData({...formData, subject: e.target.value})} className="input-field w-full" />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-400 block mb-2">Message Body</label>
            <div className="text-xs text-blue-400 mb-2 flex items-center gap-2 bg-blue-500/10 p-2 rounded border border-blue-500/20">
              <span className="font-semibold text-blue-300">Variables you can use:</span>
              <span className="font-mono">{`{business_name}, {niche}, {website}, {location}, {your_name}, {agency_name}`}</span>
            </div>
            <textarea required value={formData.body} onChange={e => setFormData({...formData, body: e.target.value})} className="input-field w-full font-mono text-sm leading-relaxed" rows={8} />
          </div>
          <div className="flex justify-end pt-2 border-t border-border">
            <button type="submit" className="primary-btn">Save Template</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3].map(i => <div key={i} className="glass-panel p-5 rounded-xl h-[280px] animate-pulse" />)}
        </div>
      ) : templates.length === 0 ? (
        <div className="glass-panel p-16 rounded-xl flex flex-col items-center justify-center text-slate-400 min-h-[300px] border-dashed">
          <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4">
            <FileText className="w-8 h-8 text-slate-500" />
          </div>
          <p className="text-lg font-medium text-white mb-2">No templates yet</p>
          <p className="text-sm max-w-sm text-center mb-6">Create your first template to start saving time, or load the defaults.</p>
          <button onClick={seedDefaultTemplates} className="primary-btn inline-flex items-center gap-2">
            Load Default Templates
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map(t => (
            <div key={t.id} className="glass-panel p-6 rounded-xl flex flex-col h-full group hover:border-blue-500/30 transition-colors">
              <div className="mb-4">
                <span className="text-[10px] font-bold tracking-wider uppercase text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded border border-blue-500/20 inline-block mb-3">
                  {t.niche || "General"}
                </span>
                <h3 className="font-semibold text-lg text-white mb-1 group-hover:text-blue-400 transition-colors">{t.name}</h3>
                <p className="text-xs text-slate-400 truncate bg-[#0A0D16] px-2 py-1.5 rounded border border-border">
                  <span className="text-slate-500 font-medium mr-1 border-r border-border pr-1">Subj:</span> 
                  {t.subject}
                </p>
              </div>
              <div className="flex-1 bg-[#050510] rounded-lg p-4 overflow-hidden relative border border-border group-hover:border-blue-500/20 transition-colors">
                <p className="text-xs text-slate-300 font-mono whitespace-pre-wrap line-clamp-6 leading-relaxed opacity-80">
                  {t.body}
                </p>
                <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-[#050510] to-transparent pointer-events-none" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
