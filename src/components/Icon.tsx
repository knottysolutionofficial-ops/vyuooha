const PATHS = {
  dashboard: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  leads: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M17 4a4 4 0 0 1 0 7M19 14.5a6 6 0 0 1 3 5.5v1',
  enquiries: 'M4 5h16v11H10l-4 4v-4H4z',
  purchases: 'M3 4h2.5l2.2 11h10l2.3-8H6.3M9 20h.01M17 20h.01',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM10.3 3h3.4l.5 2.6 1.9 1.1 2.5-.9 1.7 3-2 1.7v2.2l2 1.7-1.7 3-2.5-.9-1.9 1.1-.5 2.6h-3.4l-.5-2.6-1.9-1.1-2.5.9-1.7-3 2-1.7v-2.2l-2-1.7 1.7-3 2.5.9 1.9-1.1z',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  followUps: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  bookings: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  attendance: 'M4 6h16v15H4zM8 3v4M16 3v4M8.5 14l2.5 2.5 4.5-4.5',
  posts: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',
  reports: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  stock: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  users: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  clients: 'M3 7h6l2 2h10v11H3zM12 15.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 20a3.5 3.5 0 0 1 7 0',
  removals: 'M4 15l9-9 6 6-8 8H8zM9 10l6 6M11 20h9',
  view: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  hide: 'M4 4l16 16M10 5.7a9.6 9.6 0 0 1 2-.2c6.5 0 10 6.5 10 6.5a17 17 0 0 1-3 3.7M6.5 7.2A16.5 16.5 0 0 0 2 12s3.5 6.5 10 6.5a10 10 0 0 0 4.7-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  backup: 'M12 3v11M8 10l4 4 4-4M4 15v5h16v-5',
  calculator: 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16.5h.01M12 16.5h.01M16 16.5h.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
  more: 'M12 5h.01M12 12h.01M12 19h.01',
  close: 'M6 6l12 12M18 6L6 18',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z',
  checklist: 'M10 6h10M10 12h10M10 18h10M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17',
  place: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  whatsapp:
    'M3 21l1.6-4.8A9 9 0 1 1 8 19.5zM8.8 7.8c-1 .9-.8 2.7 1.2 4.9s4.300 2.900 5.500 1.900l.5-1.200-2.200-1.200-1 1c-1-.4-1.900-1.300-2.300-2.300l.9-1-1-2.300z',
  walkIn: 'M13 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 8.5l-1 6 3.5 2.5 1 4.5M11 14.5l-1.5 3.5-3 3.5M7.5 12.5l1-3 3.5-1 2.5 3 3 1',
  chevron: 'M6 9l6 6 6-6',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
