'use strict';

// Runs before every start, after create-config.js. Two jobs, and neither may
// stop Ghost from starting:
//
// 1. Keep uploaded themes across redeploys. Railway rebuilds the container on
//    every deploy, and only the volume survives. When a volume is attached,
//    content/themes becomes a link to a hidden .themes folder on it. Themes
//    bundled with this build (casper, source) are copied there first, so they
//    still update with Ghost. Hidden folders are not served publicly.
// 2. Never serve a 500 because the active theme is missing. If it is, switch
//    the site to a bundled theme and say so in the log.

const fs = require('fs');
const path = require('path');

const contentPath = path.join(__dirname, '..', 'content');
const themesDir = path.join(contentPath, 'themes');
const configPath = path.join(__dirname, '..', 'config.production.json');
const FALLBACK_THEMES = ['source', 'casper'];

const log = (message) => console.log(`persist-themes: ${message}`);

function persistThemes() {
  const volume = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  if (!volume) {
    log('no Railway volume, so uploaded themes last until the next deploy');
    return;
  }
  const store = path.join(volume, '.themes');

  // A restart without a redeploy keeps the container, and the link with it.
  if (fs.lstatSync(themesDir).isSymbolicLink()) {
    log(`themes already kept on the volume (${store})`);
    return;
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
  // Make the link first and swap it in only once it exists, so a failure
  // leaves the bundled themes folder in place.
  const link = `${themesDir}.link`;
  const bundled = `${themesDir}.bundled`;
  fs.rmSync(link, {force: true});
  fs.symlinkSync(store, link, 'dir');
  fs.rmSync(bundled, {recursive: true, force: true});
  fs.renameSync(themesDir, bundled);
  try {
    fs.renameSync(link, themesDir);
  } catch (err) {
    fs.renameSync(bundled, themesDir);
    fs.rmSync(link, {force: true});
    throw err;
  }
  fs.rmSync(bundled, {recursive: true, force: true});

  const kept = fs.readdirSync(store, {withFileTypes: true}).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  log(`themes are kept on the volume (${store}): ${kept.join(', ')}`);
}

const themeExists = (name) => fs.existsSync(path.join(themesDir, name, 'package.json'));

async function ensureActiveTheme() {
  const {database} = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const knex = require('knex')({...database, pool: {min: 0, max: 1}, acquireConnectionTimeout: 15000});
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
