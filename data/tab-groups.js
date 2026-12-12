const TAB_GROUPS = {
  ibadah: [
    { id: 'today', icon: 'home', label: 'Today' }
  ],
  quests: [
    { id: 'journeys', icon: 'map', label: 'Quests' }
  ],
  worship: [
    { id: 'dhikr', icon: 'beads', label: 'Tasbih' },
    { id: 'morning', icon: 'sunrise', label: 'Adhkar' },
    { id: 'duas', icon: 'hand-heart', label: 'Duas' },
    { id: 'quran', icon: 'book-open', label: 'Quran' }
  ],
  knowledge: [
    { id: 'tafsir', icon: 'book-open', label: "Qur'an" },
    { id: 'fiqh', icon: 'scales', label: 'Fiqh' },
    { id: 'heart', icon: 'heart', label: 'Heart' },
    { id: 'seerah', icon: 'scroll', label: 'Seerah' }
  ],
  profile_main: [
    { id: 'overview', icon: 'user', label: 'Overview' },
    { id: 'trophies', icon: 'trophy', label: 'Badges' },
    { id: 'stats', icon: 'trending-up', label: 'Analytics' }
  ]
};

if (typeof window !== 'undefined') window.TAB_GROUPS = TAB_GROUPS;
