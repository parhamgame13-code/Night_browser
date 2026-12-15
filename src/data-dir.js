const fs = require('node:fs');
const path = require('node:path');

// Night Browser was called Morph Browser before the NightNote rebrand (and Browser Manager
// before that). Existing profile data moves with the rename so profiles, settings and encrypted
// secrets keep working instead of starting from an empty store.
const DATA_DIR_NAME = 'night-browser';
const LEGACY_DATA_DIR_NAMES = ['morph-browser', 'browser-manager'];

// Resolve (and if needed migrate) the app data directory under Electron's appData folder.
// Returns the target directory. Migration only happens when the target does not exist yet;
// if both exist the target wins and the legacy folder is left untouched.
function resolveDataDir(appData) {
  const target = path.join(appData, DATA_DIR_NAME);
  const legacyDirs = LEGACY_DATA_DIR_NAMES.map((name) => path.join(appData, name));
  if (!fs.existsSync(target)) {
    const legacy = legacyDirs.find((dir) => fs.existsSync(dir));
    if (legacy) {
      try {
        fs.renameSync(legacy, target);
      } catch {
        fs.cpSync(legacy, target, { recursive: true });
        fs.rmSync(legacy, { recursive: true, force: true });
      }
    }
  }
  // Downloaded kernels store an absolute path to their binary; a rename moved those folders,
  // so rewrite any pointer that still references a legacy data directory.
  const browsers = path.join(target, 'browsers');
  if (fs.existsSync(browsers)) {
    for (const kernel of fs.readdirSync(browsers)) {
      const kernelDir = path.join(browsers, kernel);
      if (!fs.statSync(kernelDir).isDirectory()) continue;
      for (const version of fs.readdirSync(kernelDir)) {
        const pointer = path.join(kernelDir, version, 'executable.txt');
        if (!fs.existsSync(pointer)) continue;
        let exe = fs.readFileSync(pointer, 'utf8');
        for (const legacy of legacyDirs) {
          if (exe.includes(legacy)) exe = exe.split(legacy).join(target);
        }
        fs.writeFileSync(pointer, exe);
      }
    }
  }
  return target;
}

module.exports = { DATA_DIR_NAME, LEGACY_DATA_DIR_NAMES, resolveDataDir };
