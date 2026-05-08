import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";

export function Landing() {
  return (
    <div className="min-h-screen bg-[var(--color-base)] flex flex-col relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--color-border),_transparent_50%)] opacity-30 pointer-events-none" />
      
      <header className="px-8 py-6 relative z-10 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center">
            <span className="font-bold text-white text-lg">S</span>
          </div>
          <span className="font-bold text-white text-xl tracking-tight">Scaper</span>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center relative z-10 px-4 text-center">
        <div className="glass-panel px-4 py-1.5 rounded-full mb-8 inline-flex items-center gap-2 text-sm text-blue-400 border-blue-900/50">
          <Sparkles className="w-4 h-4" />
          <span>The Ultimate Web agency CRM</span>
        </div>
        
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-white mb-6">
          Scaper Outreach <br/>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-blue-600">
            Dashboard
          </span>
        </h1>
        
        <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-10 leading-relaxed">
          Manage leads, organize business niches, create cold email and DM scripts, track follow-ups, and prepare personalized outreach messages from one place.
        </p>

        <Link
          to="/dashboard"
          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 px-8 rounded-full transition-all inline-flex items-center gap-2 text-lg shadow-[0_0_20px_rgba(37,99,235,0.4)] hover:shadow-[0_0_30px_rgba(37,99,235,0.6)]"
        >
          Open Dashboard
          <ArrowRight className="w-5 h-5" />
        </Link>
      </main>
    </div>
  );
}
