/** Bộ nét vẽ lấy từ bản thiết kế, khung 24 × 24. */
const PATHS = {
  chat: 'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM19 12l2-1.5-2-3.5-2.4 1a7 7 0 0 0-1.7-1L14.5 4.5h-5L9.1 7a7 7 0 0 0-1.7 1L5 7l-2 3.5L5 12l-2 1.5L5 17l2.4-1a7 7 0 0 0 1.7 1l.4 2.5h5l.4-2.5a7 7 0 0 0 1.7-1l2.4 1 2-3.5Z',
  palette:
    'M12 3a9 9 0 0 0 0 18c1.500 0 2-1 1.600-2.200-.5-1.500.4-2.800 2-2.800H18a3 3 0 0 0 3-3.200C20.800 7 17 3 12 3ZM7.500 12h.01M10 7.800h.01M15 8h.01',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  send: 'M12 19V5M6 11l6-6 6 6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4',
  check: 'm5 12.5 4.5 4.5L19 7',
  chevronDown: 'm6 9 6 6 6-6',
  chevronUp: 'm6 15 6-6 6 6',
  panel: 'M7 4h10a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4ZM15 4v16',
  stop: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z',
  retry: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  file: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h4',
  attach:
    'm20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4L14.5 7',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  zoomOut: 'M5 12h14',
  zoomIn: 'M12 5v14M5 12h14',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  building:
    'M5 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M16 10h2a2 2 0 0 1 2 2v9M3 21h18M9 7.5h3M9 11.500h3M9 15.500h3',
  server:
    'M5 4h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM5 13h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2ZM7 7.500h.2M7 16.500h.2',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21a8 8 0 0 1 16 0',
  users:
    'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 5.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5',
  shield: 'M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6ZM9 12l2 2 4-4',
  reply: 'M9 6 4 11l5 5M4 11h9a7 7 0 0 1 7 7v1',
  pencil: 'M4 20h4L19 9l-4-4L4 16ZM13 7l4 4',
  copy: 'M9 8h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2',
  connect: 'M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0ZM12 18v4',
  signOut: 'M14 4H6v16h8M10 12h11M17 8l4 4-4 4',
  more: 'M5 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM19 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  thread: 'M5 4v9a4 4 0 0 0 4 4h10M15 13l4 4-4 4M10 5h10M10 10h7',
  topics: 'M10 4 8 20M16 4l-2 16M4.5 9h16M3.500 15h16',
  lock: 'M7 11h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2ZM8 11V8a4 4 0 0 1 8 0v3',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  alert: 'M12 4 2.5 20h19ZM12 10v4.5M12 17.3v.2',
  bell: 'M6 16V10.5a6 6 0 0 1 12 0V16l2 2H4ZM10 21h4',
  bellOff: 'M4 4l16 16M8 6.500a6 6 0 0 1 10 4V15M6 11v5l-2 2h13M10 21h4',
  pin: 'M9 3h6l-1 6 4 4H6l4-4ZM12 13v8',
  poll: 'M5 20V11M12 20V4M19 20v-6',
  image:
    'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8.500 8v2M4 17l5-4 3 2.500 4-4 4.500 4',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1',
  translate:
    'M4 5h9M8.500 3v2M11 5c-.5 4-3 7-7 9M6 8c1.500 3 3.500 5 6 6M12 21l4.500-11L21 21M13.500 17.500h6',
  text: 'M5 7V4h14v3M12 4v16M9 20h6',
  smile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9.5v.5M15 9.5v.5M8.5 14.5q3.500 3 7 0',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.500V21',
  play: 'M8 5.500v13l10.500-6.500Z',
  pause: 'M9 6v12M15 6v12',
  key: 'M8 11a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM11.200 12.300 20 3.500M16 7.500l3 3M13.500 10l2 2',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3.5 2',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff:
    'M4 4l16 16M9.5 6A9.5 9.5 0 0 1 21.5 12a16 16 0 0 1-2.7 3.5M6 8a16 16 0 0 0-3.5 4S6 18.5 12 18.5a9 9 0 0 0 3.5-.7',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="shrink-0"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
