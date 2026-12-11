// App-side shapes. lib/store.tsx maps the Supabase tables onto them
// (supabase/migrations): teams -> TeamRequest, team_members -> TeamMember,
// requests -> Invitation, notices -> Notice.

export type Goal = "just_experience" | "finalist" | "win";

export const GOAL_LABEL: Record<Goal, string> = {
  just_experience: "experience",
  finalist: "finalist",
  win: "win",
};

export const GOAL_OPTIONS: { value: Goal; title: string; hint: string }[] = [
  { value: "just_experience", title: "Just for experience", hint: "Relaxed, here to learn and build a portfolio" },
  { value: "finalist", title: "Aim for the finals", hint: "Serious, ready to work on a steady schedule" },
  { value: "win", title: "Go all out to win", hint: "Ready for late nights, pitch practice and more" },
];

// Roles grouped so the picker reads as short sections, not one wall of chips.
export const SKILL_GROUPS = [
  { group: "Team", skills: ["Leader", "Project manager", "Presentation", "Public speaking"] },
  { group: "Writing", skills: ["Writing", "Research", "Translation & English"] },
  { group: "Creative", skills: ["Design", "Video & content", "Photography", "Art & music"] },
  { group: "Business", skills: ["Business & finance", "Marketing & social media"] },
  { group: "Tech & science", skills: ["Software dev", "Data & stats", "Engineering", "Science / Lab"] },
  { group: "Field", skills: ["Law & policy", "Islamic studies", "Education"] },
] as const;

export const SKILLS = SKILL_GROUPS.flatMap((g) => g.skills);

export const CATEGORIES = ["Tech", "Business", "Design", "Media & film", "Writing & research", "Debate & speaking", "Islamic studies", "Law & social", "Others"] as const;
export type Category = (typeof CATEGORIES)[number];

export const PORTFOLIO_TYPES = ["Achievement", "Project", "Publication", "Experience"] as const;
export type PortfolioItem = { id: string; type: (typeof PORTFOLIO_TYPES)[number]; title: string; year: number; link: string };

export type Profile = {
  id: string;
  full_name: string;
  avatar_id: number; // 1–10, preset illustration
  major: string;
  campus: string;
  entry_year: number;
  skills: string[];
  bio: string;
  commitment_hours_per_week: number;
  commitment_goal: Goal;
  // Contacts come from profile_contacts. RLS returns them only for yourself
  // and your teammates; for everyone else they are empty.
  whatsapp: string; // required, digits as typed (08xx / +62xx)
  instagram?: string; // optional handle
  linkedin?: string; // optional username or profile URL
  data_consent: boolean;
  email?: string; // only filled for the signed-in user
  portfolio?: PortfolioItem[];
  role?: "student" | "admin"; // admins only manage the competition list
};

export type Competition = {
  id: string;
  name: string;
  organizer: string;
  category: Category;
  subcategory: string;
  link: string;
  registration_deadline: string; // ISO date
  min_team_size: number;
  max_team_size: number;
  requirements: string;
  rewards: string[]; // free-typed tags, e.g. "Prize pool Rp5 jt"
  student_added?: boolean; // added by a student, shown as "Added by a student"
  hidden?: boolean; // hidden by an admin
  poster?: string; // public URL in the Supabase Storage "posters" bucket
  added_by?: string; // profile id of whoever added it
};

export type RequestStatus = "open" | "full" | "closed";

export type TeamRequest = {
  id: string;
  competition_id: string;
  owner_id: string;
  title: string;
  icon_id: number; // 1–10, preset team icon
  needed_roles: string[];
  min_hours_per_week: number;
  goal: Goal;
  description: string;
  group_link: string;
  status: RequestStatus;
  created_at: number;
  kicked?: string[]; // profile ids removed by the owner, cannot re-request (team_kicks)
  questions?: string[]; // up to 3 owner questions, answered when someone joins
};

export type TeamMember = {
  request_id: string;
  profile_id: string;
  roles: string[];
  joined_at: number;
};

export type InvitationStatus = "pending" | "accepted" | "declined";

export type Invitation = {
  id: string;
  request_id: string;
  from_id: string;
  to_id: string;
  type: "invite" | "join";
  roles: string[];
  message: string;
  status: InvitationStatus;
  created_at: number;
  dismissed_by?: string[]; // profile ids that cleared it from their inbox
  answers?: string[]; // answers to the team's questions, same order
};

export type Notice = {
  id: string;
  to_id: string;
  text: string;
  kind: "accepted" | "declined" | "left" | "full" | "kicked";
  request_id: string;
  created_at: number;
};

/** Everything the signed-in user can see, loaded from Supabase (RLS decides what is in it). */
export type DB = {
  me: string | null;
  profiles: Profile[];
  competitions: Competition[];
  requests: TeamRequest[];
  members: TeamMember[];
  invitations: Invitation[];
  notices: Notice[];
  saved: string[]; // saved competition ids
};

export const DEFAULT_CAMPUS = "UIN Sunan Gunung Djati Bandung";

/** Max lengths for free-text fields, shared by every form. */
export const MAX = {
  name: 50,
  email: 80,
  campus: 80,
  major: 60,
  bio: 160,
  whatsapp: 16,
  instagram: 30,
  linkedin: 100,
  teamName: 30,
  teamDesc: 200,
  compName: 80,
  organizer: 60,
  compType: 40,
  link: 200,
  reward: 40,
  rules: 300,
  question: 120,
  answer: 200,
} as const;

/** Most questions a team owner can ask people who join. */
export const MAX_QUESTIONS = 3;

/** Ready-made questions owners can tap to add. */
export const SUGGESTED_QUESTIONS = [
  "Which tools or tech stack do you usually use?",
  "Do you prefer working online or meeting in person?",
  "Why do you want to join this competition?",
];

/** Team group link: WhatsApp, Telegram or Discord invite. */
export const GROUP_LINK_RE = /^https:\/\/(chat\.whatsapp\.com|t\.me|telegram\.me|discord\.gg|discord\.com\/invite)\/\S+$/;

export type GroupApp = "whatsapp" | "telegram" | "discord";
export function groupLinkApp(link: string): GroupApp {
  if (/t\.me|telegram\.me/.test(link)) return "telegram";
  if (/discord/.test(link)) return "discord";
  return "whatsapp";
}
export function groupLinkLabel(link: string): string {
  return { whatsapp: "Team WhatsApp", telegram: "Team Telegram", discord: "Team Discord" }[groupLinkApp(link)];
}
