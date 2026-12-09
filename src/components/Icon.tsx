import {
  Activity, Bell, Briefcase, Calendar, Car, ChevronLeft, Flower2, HeartPulse, Home, Landmark, LayoutDashboard,
  Lock, MapPin, Menu, NotebookPen, PawPrint, Inbox, Plus, Moon, Search, MessageSquare, Cloud, CloudRain, CloudSun, CloudLightning, CloudSnow, CloudFog, Repeat, Settings, Sparkles, Sun, Users, X, type LucideProps,
} from "lucide-react";

const MAP = {
  activity: Activity, bell: Bell, briefcase: Briefcase, calendar: Calendar, car: Car, back: ChevronLeft,
  flower: Flower2, heart: HeartPulse, home: Home, landmark: Landmark, layout: LayoutDashboard, lock: Lock, pin: MapPin,
  menu: Menu, paw: PawPrint, note: NotebookPen, inbox: Inbox, plus: Plus, moon: Moon, search: Search, message: MessageSquare, cloud: Cloud, rain: CloudRain, partly: CloudSun, storm: CloudLightning, snow: CloudSnow, fog: CloudFog, repeat: Repeat, settings: Settings, sparkles: Sparkles, sun: Sun, users: Users, close: X,
};

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = MAP[name as keyof typeof MAP] ?? Sparkles;
  return <C strokeWidth={1.5} {...props} />;
}
