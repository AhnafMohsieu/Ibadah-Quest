(function() {
  // Single source of truth: which panels belong to which nav section.
  window.PANEL_SECTIONS = {
    home: ['panel-today'],
    quests: ['panel-journeys'],
    worship: ['panel-dhikr', 'panel-morning', 'panel-evening', 'panel-duas', 'panel-situational', 'panel-quran', 'panel-hadith', 'panel-fasting', 'panel-charity', 'panel-memorization'],
    knowledge: ['panel-knowledge'],
    profile: ['panel-overview', 'panel-trophies', 'panel-stats', 'panel-settings']
  };
})();
