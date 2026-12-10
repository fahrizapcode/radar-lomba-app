// Stroke icons used across the app (24x24 grid).
type P = { size?: number; color?: string; strokeWidth?: number; className?: string };

function make(paths: React.ReactNode, defaults: { sw?: number } = {}) {
  return function Icon({ size = 20, color = "currentColor", strokeWidth, className }: P) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth ?? defaults.sw ?? 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
        {paths}
      </svg>
    );
  };
}

export const IconBack = make(<path d="M15 18l-6-6 6-6" />);
export const IconChevronRight = make(<path d="M9 18l6-6-6-6" />);
export const IconArrow = make(<path d="M5 12h14M13 6l6 6-6 6" />, { sw: 2.2 });
export const IconClose = make(<path d="M6 6l12 12M18 6L6 18" />, { sw: 2.2 });
export const IconCheck = make(<path d="M5 12l5 5 9-10" />, { sw: 3 });
export const IconDash = make(<path d="M6 12h12" />, { sw: 3 });
export const IconSearch = make(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>, { sw: 2.2 });
export const IconFilter = make(<path d="M4 6h16M7 12h10M10 18h4" />);
export const IconBell = make(<><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>);
export const IconBookmark = make(<path d="M6 3h12v18l-6-4-6 4z" />);
export const IconTrophy = make(<><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></>);
export const IconInbox = make(<><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z" /></>);
export const IconTeam = make(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>);
export const IconUser = make(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>);
export const IconChat = make(<path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z" />);
export const IconExternal = make(<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />);
export const IconSend = make(<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />, { sw: 2.2 });
export const IconInfo = make(<><circle cx="12" cy="12" r="9" /><path d="M12 8h.01M11 12h1v5h1" /></>);
export const IconPlus = make(<path d="M12 5v14M5 12h14" />);
export const IconEye = make(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const IconEyeOff = make(<><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.4 3.3M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.9 0 3.6-.6 5-1.5" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" /></>);
export const IconPencil = make(<><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>);
export const IconTrash =make(<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>);
export const IconBookmarkOff = make(<><path d="M6 3h12v18l-6-4-6 4z" /><path d="M9 9.5h6" /></>);
export const IconClock =make(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const IconCode = make(<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />);
export const IconBriefcase = make(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>);
export const IconPalette = make(<><path d="M12 3a9 9 0 0 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A4.7 4.7 0 0 0 22 9.7C22 5.9 17.5 3 12 3z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10" cy="7" r="1" /><circle cx="15" cy="7" r="1" /></>);
export const IconDoc = make(<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></>);
export const IconFilm = make(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" /></>);
export const IconMic = make(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>);
export const IconMoon = make(<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />);
export const IconScale = make(<><path d="M12 4v16M7 20h10M5 7h14" /><path d="M5 7l-3 6a3 3 0 0 0 6 0L5 7zM19 7l-3 6a3 3 0 0 0 6 0l-3-6z" /></>);
export const IconGrid = make(<><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></>);
// Simple marks for the team group apps (WhatsApp, Telegram, Discord).
export const IconWhatsApp = make(<><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z" /><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.5-2-1-1 .8a4.5 4.5 0 0 1-2.3-2.3l.8-1-1-2z" /></>);
export const IconTelegram = make(<path d="M21 4L3 11l6 2.5M21 4l-3 16-9-6.5M21 4L9 13.5V19l3-3.2" />);
export const IconDiscord = make(<><path d="M8 5.5c-1.7.3-3.2.9-4.5 1.8C2 10.5 1.6 13.6 2 16.7 3.6 18 5.2 18.7 6.8 19.2l1.2-1.9M16 5.5c1.7.3 3.2.9 4.5 1.8 1.5 3.2 1.9 6.3 1.5 9.4-1.6 1.3-3.2 2-4.8 2.5L16 17.3" /><path d="M6.5 16c3.6 1.6 7.4 1.6 11 0M8 5.5l.6 1.3a12 12 0 0 1 6.8 0L16 5.5" /><circle cx="9" cy="12.5" r="1.2" /><circle cx="15" cy="12.5" r="1.2" /></>);
