import {
  LayoutDashboard,
  Files,
  ScanText,
  BriefcaseBusiness,
  Mic,
  BookOpen,
  MessageSquare,
  Settings,
  Shield,
} from 'lucide-react';
export const pages = [
  ['/dashboard', 'Overview', LayoutDashboard],
  ['/resumes', 'Resume Manager', Files],
  ['/ats-analyzer', 'Resume Analyzer', ScanText],
  ['/jd-matcher', 'Job Match', BriefcaseBusiness],
  ['/mock-interview', 'Mock Interviews', Mic],
  ['/learning', 'Learning Hub', BookOpen],
  ['/rag', 'AI Career Assistant', MessageSquare],
  ['/settings', 'Settings', Settings],
  ['/admin', 'Administration', Shield],
] as const;
