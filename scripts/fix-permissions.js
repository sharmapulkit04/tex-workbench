/**
 * electron-builder afterPack hook.
 * Ensures all bundled PyInstaller binaries are executable inside the .app bundle.
 * PyInstaller's "onedir" mode produces the main binary plus shared libraries —
 * all need to be executable.
 */
const path = require('path');
const fs = require('fs');

function chmodRecursive(dir, count) {
  if (!fs.existsSync(dir)) return count;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      count = chmodRecursive(fullPath, count);
    } else {
      try {
        const stat = fs.statSync(fullPath);
        // Make executable if it's a binary (no extension or .so/.dylib)
        const ext = path.extname(entry.name).toLowerCase();
        const isBinary =
          ext === '' ||
          ext === '.so' ||
          ext === '.dylib' ||
          ext === '.pyd';
        if (isBinary && !(stat.mode & fs.constants.S_IXUSR)) {
          fs.chmodSync(fullPath, 0o755);
          count++;
        }
      } catch {
        // skip files we can't stat
      }
    }
  }
  return count;
}

exports.default = async function (context) {
  if (process.platform !== 'darwin') return;

  const appOutDir = context.appOutDir;
  const resourcesDir = path.join(
    appOutDir,
    `${context.packager.appInfo.productFilename}.app`,
    'Contents',
    'Resources',
    'tex-parse-api'
  );

  if (!fs.existsSync(resourcesDir)) {
    console.warn(`[fix-permissions] tex-parse-api dir not found at ${resourcesDir}`);
    return;
  }

  const count = chmodRecursive(resourcesDir, 0);
  console.log(`[fix-permissions] Made ${count} files executable in ${resourcesDir}`);
};
