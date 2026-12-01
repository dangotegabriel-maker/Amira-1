'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const project = 'amira-db680';
const root = path.resolve(__dirname, '..', '.local', 'firebase', project);
const check = (ok, message) => { if (!ok) throw new Error(message); };
function contained(base, relative) {
  check(typeof relative === 'string' && relative.length > 0 && !path.isAbsolute(relative), 'Invalid snapshot path');
  const result = path.resolve(base, relative);
  check(result.startsWith(base + path.sep), 'Snapshot path escapes its directory');
  return result;
}
function files(dir) {
  check(!fs.lstatSync(dir).isSymbolicLink(), 'Snapshot links are not allowed');
  return fs.readdirSync(dir).sort().flatMap(name => {
    const target = path.join(dir, name), stat = fs.lstatSync(target);
    check(!stat.isSymbolicLink(), 'Snapshot links are not allowed');
    return stat.isDirectory() ? files(target) : [target];
  });
}
function verify(dir, { base = root, seal = true, allowPendingCopy = false } = {}) {
  dir = path.resolve(dir);
  check(dir.startsWith(base + path.sep), 'Snapshots must be inside the dedicated local project directory');
  check(fs.realpathSync(dir) === dir && fs.realpathSync(base) === base, 'Snapshot directory must not be redirected');
  check(allowPendingCopy || !fs.existsSync(`${dir}.copy-intent.json`) || fs.existsSync(`${dir}.copy.json`), 'Recovery copy is incomplete; refusing import');
  const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const all = files(dir);
  const manifest = json(path.join(dir, 'firebase-export-metadata.json'));
  check(typeof manifest.version === 'string', 'Missing Firebase export version');
  for (const service of ['auth', 'firestore', 'storage']) {
    check(manifest[service]?.path === `${service}_export`, `Missing or unexpected ${service} export path`);
    check(fs.statSync(contained(dir, manifest[service].path)).isDirectory(), `Missing ${service} directory`);
  }
  const auth = json(path.join(dir, 'auth_export', 'accounts.json'));
  check(Array.isArray(auth.users), 'Invalid Auth accounts export');
  check(json(path.join(dir, 'auth_export', 'config.json'))?.signIn, 'Invalid Auth configuration export');
  const firestoreMetadata = contained(dir, manifest.firestore.metadata_file);
  check(firestoreMetadata.startsWith(path.join(dir, 'firestore_export') + path.sep), 'Invalid Firestore metadata location');
  check(fs.statSync(firestoreMetadata).size > 0, 'Empty Firestore metadata');
  const firestoreFiles = all.filter(f => f.startsWith(path.join(dir, 'firestore_export') + path.sep));
  // Firestore 1.22.0 emits only this metadata file for an empty database.
  // Accept that known empty encoding; never treat arbitrary missing shards as empty.
  const knownEmpty = manifest.firestore.version === '1.22.0' && firestoreFiles.length === 1
    && fs.readFileSync(firestoreMetadata).toString('hex') === 'b86d444e01000133052b2843000001';
  if (!knownEmpty) {
    check(firestoreFiles.some(f => f.endsWith('.export_metadata')), 'Missing Firestore collection metadata');
    check(firestoreFiles.some(f => /[\\/]output-\d+$/.test(f)), 'Missing Firestore data shard');
  }
  check(Array.isArray(json(path.join(dir, 'storage_export', 'buckets.json')).buckets), 'Invalid Storage buckets export');
  const metadataDir = path.join(dir, 'storage_export', 'metadata');
  check(fs.statSync(path.join(dir, 'storage_export', 'blobs')).isDirectory(), 'Missing Storage blobs directory');
  for (const metadataFile of files(metadataDir)) {
    check(metadataFile.endsWith('.json'), 'Unexpected Storage metadata file');
    json(metadataFile);
    const relative = path.relative(metadataDir, metadataFile).slice(0, -5);
    check(fs.statSync(contained(path.join(dir, 'storage_export', 'blobs'), relative)).isFile(), 'Missing Storage blob');
  }
  const hashes = Object.fromEntries(all.map(file => [path.relative(dir, file), crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
  if (!allowPendingCopy && fs.existsSync(`${dir}.copy-intent.json`)) {
    const intent = json(`${dir}.copy-intent.json`), completed = json(`${dir}.copy.json`);
    const actual = Object.fromEntries(all.map(file => [path.relative(dir, file), {
      bytes: fs.statSync(file).size, sha256: hashes[path.relative(dir, file)],
    }]));
    check(intent.destination === dir && completed.destination === dir && completed.source === intent.source
      && JSON.stringify(completed.files) === JSON.stringify(actual), 'Recovery completion record does not match snapshot');
  }
  const record = `${dir}.verified.json`;
  if (fs.existsSync(record)) {
    const saved = json(record);
    check(saved.project === project && JSON.stringify(saved.files) === JSON.stringify(hashes), 'Snapshot has changed since verification; refusing import');
  } else if (seal) {
    fs.writeFileSync(record, JSON.stringify({ project, verifiedAt: new Date().toISOString(), files: hashes }, null, 2), { flag: 'wx' });
  }
  return { path: dir, files: all.length, bytes: all.reduce((sum, file) => sum + fs.statSync(file).size, 0),
    exportedAt: fs.statSync(path.join(dir, 'firebase-export-metadata.json')).mtimeMs };
}
function inventory(dir) {
  return Object.fromEntries(files(dir).map(file => [path.relative(dir, file), {
    bytes: fs.statSync(file).size,
    sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  }]));
}
function recover(source, destination) {
  source = path.resolve(source);
  destination = path.resolve(destination);
  const runs = path.resolve(__dirname, '..', '.local', 'firebase-runs');
  check(path.dirname(path.dirname(source)) === runs && /^firebase-export-[A-Za-z0-9]+$/.test(path.basename(source)), 'Unexpected Firebase temporary export path');
  check(path.dirname(destination) === root && fs.realpathSync(root) === root, 'Recovery destination must be a direct child of the snapshot directory');
  check(!fs.existsSync(destination) && !fs.existsSync(`${destination}.verified.json`) && !fs.existsSync(`${destination}.copy.json`), 'Recovery destination already exists; refusing overwrite');
  verify(source, { base: runs, seal: false });
  const before = inventory(source);
  // Retain the intent forever. Without the completion record, later startup must refuse import.
  fs.writeFileSync(`${destination}.copy-intent.json`, JSON.stringify({ source, destination, startedAt: new Date().toISOString() }), { flag: 'wx' });
  fs.mkdirSync(destination);
  function copyTree(from, to) {
    for (const entry of fs.readdirSync(from).sort()) {
      const src = path.join(from, entry), dst = path.join(to, entry), stat = fs.lstatSync(src);
      check(!stat.isSymbolicLink(), 'Snapshot links are not allowed');
      if (stat.isDirectory()) { fs.mkdirSync(dst); copyTree(src, dst); }
      else {
        fs.copyFileSync(src, dst, fs.constants.COPYFILE_EXCL);
        // Preserve export time: a rescued older snapshot must not outrank a newer export.
        fs.utimesSync(dst, stat.atime, stat.mtime);
      }
    }
  }
  copyTree(source, destination);
  const same = actual => JSON.stringify(actual) === JSON.stringify(before);
  check(same(inventory(destination)), 'Copied snapshot size/hash mismatch');
  check(same(inventory(source)), 'Source export changed during recovery');
  verify(destination, { seal: false, allowPendingCopy: true });
  fs.writeFileSync(`${destination}.copy.json`, JSON.stringify({ source, destination, copiedAt: new Date().toISOString(), files: before }, null, 2), { flag: 'wx' });
  return { ...verify(destination), source, allSizesAndHashesMatch: true, sourceUnchanged: true };
}
try {
  const [action, target, destination] = process.argv.slice(2);
  if (action === 'verify') console.log(JSON.stringify(verify(target)));
  else if (action === 'recover') console.log(JSON.stringify(recover(target, destination)));
  else if (action === 'latest') {
    const dirs = fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory());
    // Fail closed on ANY incomplete candidate, rather than silently reverting to stale data.
    const snapshots = dirs.map(e => verify(path.join(root, e.name)));
    // An exit path is named at startup, possibly before an in-session backup.
    // Order by completed export manifest time, not the reserved directory name.
    snapshots.sort((a, b) => b.exportedAt - a.exportedAt || b.path.localeCompare(a.path));
    if (snapshots.length) console.log(snapshots[0].path);
  } else throw new Error('Use verify <directory>, recover <source> <new destination>, or latest');
} catch (error) {
  // Do not print parsed Auth contents or other data in diagnostic errors.
  console.error(`Snapshot validation failed: ${error instanceof SyntaxError ? 'invalid JSON' : error.message}`);
  process.exitCode = 1;
}
