'use strict';

// Runs before every start, after create-config.js. Two jobs, and neither may
// stop Ghost from starting:
//
// 1. Keep uploaded themes across redeploys. Railway rebuilds the container on
//    every deploy, and only the volume survives. When a volume is attached,
//    content/themes becomes a link to a folder on it. Themes
//    bundled with this build (casper, source) are copied there first, so they
//    still update with Ghost. The volume is served publicly, so the folder's
//    name is random.
// 2. Never serve a 500 because the active theme is missing. If it is, switch
//    the site to a bundled theme and say so in the log.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const contentPath = path.join(__dirname, '..', 'content');
const themesDir = path.join(contentPath, 'themes');
const configPath = path.join(__dirname, '..', 'config.production.json');
const FALLBACK_THEMES = ['source', 'casper'];

const log = (message) => console.log(`persist-themes: ${message}`);

// The volume is served as /content/images/, so the theme folder gets a random
// name nobody can guess; Ghost does not list folders. Earlier versions used
// ".themes", which is renamed on the same volume.
function themeStore(volume) {
  const existing = fs.readdirSync(volume).find((name) => /^\.themes-[0-9a-f]{32}$/.test(name));
  if (existing) {
    return path.join(volume, existing);
  }
  const store = path.join(volume, `.themes-${crypto.randomBytes(16).toString('hex')}`);
  const legacy = path.join(volume, '.themes');
  if (fs.existsSync(legacy)) {
    fs.renameSync(legacy, store);
  }
  return store;
}

function persistThemes() {
  const volume = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (!volume) {
    log('no Railway volume, so uploaded themes last until the next deploy');
    return;
  }
  const store = themeStore(volume);

  // A restart without a redeploy keeps the container, and the link with it.
  if (fs.lstatSync(themesDir).isSymbolicLink()) {
    if (fs.readlinkSync(themesDir) === store) {
      log('themes already kept on the volume');
      return;
    }
    fs.rmSync(themesDir, {force: true});
    fs.mkdirSync(themesDir);
  }

  fs.mkdirSync(store, {recursive: true});
  for (const entry of fs.readdirSync(themesDir, {withFileTypes: true})) {
    if (!entry.isDirectory()) {
      continue;
    }
    const target = path.join(store, entry.name);
    fs.rmSync(target, {recursive: true, force: true});
    fs.cpSync(path.join(themesDir, entry.name), target, {recursive: true});
  }
  // The bundled themes are now copied to the volume. Make the link first, then
  // replace the folder with it. The folder comes from the image, and overlay
  // filesystems refuse to rename it (EXDEV), so it is deleted, not renamed.
  // If the swap fails, the themes are copied back so Ghost still has them.
  const link = `${themesDir}.link`;
  fs.rmSync(link, {force: true});
  fs.symlinkSync(store, link, 'dir');
  try {
    fs.rmSync(themesDir, {recursive: true, force: true});
    fs.renameSync(link, themesDir);
  } catch (err) {
    fs.rmSync(link, {force: true});
    if (!fs.existsSync(themesDir)) {
      fs.cpSync(store, themesDir, {recursive: true});
    }
    throw err;
  }

  const kept = fs.readdirSync(store, {withFileTypes: true}).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  log(`themes are kept on the volume: ${kept.join(', ')}`);
}

const themeExists = (name) => fs.existsSync(path.join(themesDir, name, 'package.json'));

async function ensureActiveTheme() {
  const {database} = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  // Ghost's config says "mysql", but the driver Ghost ships is mysql2.
  const client = database.client === 'mysql' ? 'mysql2' : database.client;
  const knex = require('knex')({...database, client, pool: {min: 0, max: 1}, acquireConnectionTimeout: 15000});
  try {
    // A fresh database has no settings yet; Ghost creates them with a bundled theme.
    if (!(await knex.schema.hasTable('settings'))) {
      return;
    }
    const row = await knex('settings').where({key: 'active_theme'}).first('value');
    const active = row && row.value;
    if (!active || themeExists(active)) {
      return;
    }
    const fallback = FALLBACK_THEMES.find(themeExists);
    if (!fallback) {
      log(`WARNING: the active theme "${active}" is missing and no bundled theme was found`);
      return;
    }
    await knex('settings').where({key: 'active_theme'}).update({value: fallback});
    log(`WARNING: the active theme "${active}" is missing, so the site now uses "${fallback}". ` +
      `Upload "${active}" again in Ghost Admin > Settings > Design & branding > Change theme, then activate it.`);
  } finally {
    await knex.destroy();
  }
}

async function main() {
  try {
    persistThemes();
  } catch (err) {
    log(`WARNING: could not keep themes on the volume: ${err.message}`);
  }
  try {
    await ensureActiveTheme();
  } catch (err) {
    log(`WARNING: could not check the active theme: ${err.message}`);
  }
}

main();
