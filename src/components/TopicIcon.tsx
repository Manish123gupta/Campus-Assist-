import {
  Briefcase,
  Building2,
  ClipboardList,
  GraduationCap,
  HeartHandshake,
  Wallet,
} from "lucide-react";
import { TopicIconName } from "@/types/chat";

interface TopicIconProps {
  name: TopicIconName;
  className?: string;
}

/**
 * Reusable icon mapper so both the Sidebar and WelcomeScreen
 * display matching icons for each university helpdesk topic.
 */
export function TopicIcon({ name, className = "h-5 w-5" }: TopicIconProps) {
  switch (name) {
    case "graduation":
      return <GraduationCap className={className} aria-hidden="true" />;
    case "briefcase":
      return <Briefcase className={className} aria-hidden="true" />;
    case "clipboard":
      return <ClipboardList className={className} aria-hidden="true" />;
    case "wallet":
      return <Wallet className={className} aria-hidden="true" />;
    case "heart":
      return <HeartHandshake className={className} aria-hidden="true" />;
    case "building":
      return <Building2 className={className} aria-hidden="true" />;
  }
}
