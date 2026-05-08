import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, Users, UserPlus, FileText, Send, Upload, Settings, X, CalendarCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Leads", href: "/leads", icon: Users },
  { name: "Follow-ups", href: "/follow-ups", icon: CalendarCheck },
  { name: "Add Lead", href: "/leads/new", icon: UserPlus },
  { name: "Templates", href: "/templates", icon: FileText },
  { name: "Generate Message", href: "/generate", icon: Send },
  { name: "Import", href: "/import", icon: Upload },
  { name: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar({ onClose }: { onClose?: () => void }) {
  const location = useLocation();

  return (
    <div className="flex h-full w-64 flex-col bg-[#080B14] border-r border-[#1F2937] text-white transition-all">
      <div className="flex h-16 items-center justify-between flex-shrink-0 px-6 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(37,99,235,0.4)]">
            <span className="font-bold text-lg leading-none">S</span>
          </div>
          <span className="font-semibold tracking-tight text-lg">Scaper</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="md:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
      <div className="flex flex-1 flex-col overflow-y-auto px-4 py-6">
        <nav className="flex-1 space-y-1">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={onClose}
                className={cn(
                  isActive
                    ? "bg-blue-600/10 text-blue-500 shadow-[inset_2px_0_0_#3B82F6]"
                    : "text-slate-400 hover:bg-white/5 hover:text-white",
                  "group flex items-center rounded-md px-3 py-2.5 text-sm font-medium transition-all duration-200"
                )}
              >
                <item.icon
                  className={cn(
                    isActive ? "text-blue-500" : "text-slate-500 group-hover:text-white",
                    "mr-3 h-5 w-5 flex-shrink-0 transition-colors duration-200"
                  )}
                  aria-hidden="true"
                />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="p-4 border-t border-[#1F2937]">
        <div className="flex items-center text-sm text-slate-400 p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer">
          <div className="w-8 h-8 rounded-full bg-blue-900/40 text-blue-400 border border-blue-500/20 flex items-center justify-center mr-3">
            <span className="font-medium text-xs">U</span>
          </div>
          <div className="flex flex-col">
            <span className="text-white font-medium text-xs">Demo User</span>
            <span className="text-[10px] text-slate-500">Free Plan</span>
          </div>
        </div>
      </div>
    </div>
  );
}
