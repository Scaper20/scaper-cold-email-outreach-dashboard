import { useState, ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { calculateLeadScore, getScoringSettings } from "@/lib/scoring";

export function AddLead() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [formData, setFormData] = useState({
    business_name: "", niche: "", website: "", instagram: "",
    email: "", phone: "", location: "", source: "", notes: "", status: "New"
  });

  const handleChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const scoringSettings = await getScoringSettings();
      const scoringParams = calculateLeadScore(formData, scoringSettings);
      const leadData = { ...formData, ...scoringParams };

      const { error } = await supabase.from("leads").insert([leadData]);
      if (error) throw error;
      navigate("/leads");
    } catch (error) {
      console.error("Error adding lead:", error);
      setErrorMsg("Failed to add lead. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Add New Lead</h1>
        <p className="text-slate-400 text-sm">Manually add a new prospect to your pipeline.</p>
      </div>
      {errorMsg && <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl">{errorMsg}</div>}
      <form onSubmit={handleSubmit} className="glass-panel p-6 sm:p-8 rounded-xl space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Business Name *</label>
            <input required type="text" name="business_name" value={formData.business_name} onChange={handleChange} className="input-field w-full bg-[#050510]" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Niche</label>
            <input type="text" name="niche" value={formData.niche} onChange={handleChange} className="input-field w-full bg-[#050510]" placeholder="e.g. Salons, Real Estate" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Email</label>
            <input type="email" name="email" value={formData.email} onChange={handleChange} className="input-field w-full bg-[#050510]" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Phone</label>
            <input type="tel" name="phone" value={formData.phone} onChange={handleChange} className="input-field w-full bg-[#050510]" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Website</label>
            <input type="url" name="website" value={formData.website} onChange={handleChange} className="input-field w-full bg-[#050510]" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Instagram</label>
            <input type="text" name="instagram" value={formData.instagram} onChange={handleChange} className="input-field w-full bg-[#050510]" placeholder="@username" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Location</label>
            <input type="text" name="location" value={formData.location} onChange={handleChange} className="input-field w-full bg-[#050510]" />
          </div>
          <div className="space-y-2">
            <label className="text-sm text-slate-400 font-medium">Status</label>
            <select name="status" value={formData.status} onChange={handleChange} className="input-field w-full appearance-none bg-[#050510]">
              <option value="New">New</option>
              <option value="Contacted">Contacted</option>
              <option value="Followed Up">Followed Up</option>
              <option value="Interested">Interested</option>
              <option value="Not Interested">Not Interested</option>
              <option value="Closed">Closed</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm text-slate-400 font-medium">Notes</label>
          <textarea name="notes" rows={4} value={formData.notes} onChange={handleChange} className="input-field w-full resize-none bg-[#050510]" />
        </div>
        <div className="flex justify-end pt-6 border-t border-border">
          <button type="button" onClick={() => navigate("/leads")} className="secondary-btn mr-4">Cancel</button>
          <button type="submit" disabled={loading} className="primary-btn">
            {loading ? "Saving..." : "Save Lead"}
          </button>
        </div>
      </form>
    </div>
  );
}
