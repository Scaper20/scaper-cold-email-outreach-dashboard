import { useState, useRef, ChangeEvent, DragEvent } from "react";
import Papa from "papaparse";
import { supabase } from "@/lib/supabase";
import { Upload, FileSpreadsheet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { calculateLeadScore, getScoringSettings } from "@/lib/scoring";

export function CSVImport() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    parseFile(file);
  }

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === "text/csv") {
      parseFile(file);
    } else {
      setErrorMsg("Please upload a valid CSV file.");
      setTimeout(() => setErrorMsg(""), 3000);
    }
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
  };

  const parseFile = (file: File) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setData(results.data);
      }
    });
  };

  const handleImport = async () => {
    if (data.length === 0) return;
    setLoading(true);
    
    try {
      const scoringSettings = await getScoringSettings();

      // Map data to expected columns
      const formattedData = data.map(row => {
        const leadData = {
          business_name: row.business_name || row.Name || row.business || "Unknown",
          instagram: row.instagram || row.IG || "",
          email: row.email || row.Email || "",
          phone: row.phone || row.Phone || "",
          website: row.website || row.Website || "",
          niche: row.niche || row.Niche || "",
          location: row.location || row.Location || "",
          notes: row.notes || row.Notes || "",
          source: row.source || "CSV Import",
          status: "New" as "New"
        };
        
        const scoringParams = calculateLeadScore(leadData, scoringSettings);
        return { ...leadData, ...scoringParams };
      });

      const { error } = await supabase.from("leads").insert(formattedData);
      if (error) throw error;
      navigate("/leads");
    } catch (err) {
      console.error(err);
      setErrorMsg("Error importing leads. Ensure Supabase is configured and tables exist.");
      setTimeout(() => setErrorMsg(""), 5000);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Import Leads</h1>
        <p className="text-slate-400 text-sm max-w-2xl">Upload a CSV file to bulk import leads. Expected columns: business_name, instagram, email, phone, website, niche, location, notes, source.</p>
      </div>

      <div 
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`glass-panel p-12 rounded-xl text-center border-dashed border-2 relative transition-all duration-200 ${
          isDragActive ? 'border-blue-500 bg-blue-500/5' : 'border-border hover:border-slate-600'
        }`}
      >
        <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mx-auto mb-4">
          <Upload className={`w-8 h-8 ${isDragActive ? 'text-blue-400 animate-bounce' : 'text-slate-400'}`} />
        </div>
        <p className="text-white font-medium mb-1">Click to upload or drag and drop</p>
        <p className="text-slate-500 text-sm mb-6">CSV files only</p>
        {errorMsg && <div className="text-red-400 text-sm mb-4">{errorMsg}</div>}
        <button onClick={() => fileInputRef.current?.click()} className="primary-btn px-6">Select File</button>
        <input 
          type="file" 
          accept=".csv" 
          ref={fileInputRef} 
          onChange={handleFileUpload} 
          className="hidden" 
        />
      </div>

      {data.length > 0 && (
        <div className="glass-panel rounded-xl overflow-hidden animate-in fade-in slide-in-from-bottom-4 shadow-[0_8px_32px_rgba(0,0,0,0.3)] border-blue-500/20">
          <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-[#0A0D16]">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-blue-500" />
              Preview mapping ({data.length} rows)
            </h3>
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button onClick={() => setData([])} className="secondary-btn flex-1 sm:flex-none">Cancel</button>
              <button onClick={handleImport} disabled={loading} className="primary-btn flex-1 sm:flex-none relative overflow-hidden group">
                <span className="relative z-10">{loading ? "Importing..." : "Confirm Import"}</span>
                {loading && <div className="absolute inset-0 bg-white/20 animate-pulse" />}
              </button>
            </div>
          </div>
          <div className="overflow-x-auto min-h-[200px] custom-scrollbar">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-[11px] text-slate-400 font-bold uppercase tracking-wider border-b border-border bg-[#050510]">
                <tr>
                  <th className="px-6 py-4">Business Name</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4">IG</th>
                  <th className="px-6 py-4">Niche</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 bg-[#0A0A0A]">
                {data.slice(0, 10).map((row, i) => (
                  <tr key={i} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3 text-white font-medium">{row.business_name || row.Name || <span className="text-red-400">Missing</span>}</td>
                    <td className="px-6 py-3 text-slate-400">{row.email || row.Email || "—"}</td>
                    <td className="px-6 py-3 text-slate-400">{row.phone || row.Phone || "—"}</td>
                    <td className="px-6 py-3 text-slate-400">{row.instagram || row.IG || "—"}</td>
                    <td className="px-6 py-3 text-slate-400">{row.niche || row.Niche || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.length > 10 && (
              <div className="p-4 text-center text-xs text-slate-500 border-t border-border bg-[#050510]">
                Showing first 10 rows. <span className="text-white font-medium">{data.length - 10} more rows</span> will be imported.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
