'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PRELOAD_DEPS = {
  'state.js': ['state-schema.js', 'state-compaction.js'],
  'cloud-sync.js': ['cloud-auth.js', 'sync-queue.js'],
  'actions.js': ['dialogs.js', 'settings.js', 'data-transfer.js', 'info-modals.js']
};

function loadFile(filePath, overrides) {
  const sandbox = {
    window: {},
    console,
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    },
    iqIcon: () => ''
  };
  Object.assign(sandbox, overrides || {});
  const base = path.basename(filePath);
  const dir = path.dirname(filePath);
  const deps = PRELOAD_DEPS[base] || [];
  for (const dep of deps) {
    const depPath = path.join(dir, dep);
    if (fs.existsSync(depPath)) {
      const depCode = fs.readFileSync(depPath, 'utf8');
      vm.runInNewContext(depCode, sandbox, { filename: depPath });
    }
  }
  const code = fs.readFileSync(filePath, 'utf8');
  vm.runInNewContext(code, sandbox, { filename: filePath });
  return sandbox;
}

module.exports = { loadFile };
