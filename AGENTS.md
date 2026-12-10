# Ghost Railway Boilerplate Maintenance

## Repository model

This repository is the published standalone `ghost` npm package, unpacked at the
repository root, plus a small Railway/Cloudinary customization layer. It is not
the full TryGhost/Ghost monorepo and must not be updated by copying the monorepo
root.

The package-owned files should match the official `ghost@<version>` npm artifact.
Keep local changes out of package-owned core files whenever possible.

## Custom files and behavior that must survive upgrades

- `script/create-config.js` generates `config.production.json` from Railway
  environment variables immediately before every production start.
- `script/postinstall.js` verifies the bootstrap files and generates config.
- `script/persist-themes.js` runs before every start, after `create-config.js`.
  With a Railway volume (`RAILWAY_VOLUME_MOUNT_PATH`), it links
  `content/themes` to a `.themes-<random>` folder on the volume, so themes
  uploaded in Ghost Admin survive redeploys, and refreshes the bundled themes
  there from the build. If the active theme is missing, it switches the site
  to `source` (or `casper`) and logs a warning instead of letting every page
  return 500. It never stops Ghost from starting. The volume is served as
  `/content/images/`, and Ghost serves dot-folders there, so the folder name
  is random rather than hidden.
- `content/adapters/storage/cloudinary-storage/` is the custom image adapter.
- `railway.json`, `.env.example`, `.gitignore`, `README.md`, `docs/`, and this
  file are boilerplate-owned rather than Ghost-package-owned.
- `package.json` adds the `config:create`, `postinstall`, `prestart` (which
  runs `create-config.js` and then `persist-themes.js`), and `start` scripts plus the `cloudinary` and `dotenv` dependencies.
- `npm start` and the legacy
  `npm run postinstall && npm run start` command must remain valid.
- With `CLOUDINARY_URL`, images use `cloudinary-storage`; media and files remain
  on Ghost's local adapters. Without it, Ghost uses its upstream local storage.
- Images uploaded before Cloudinary was enabled keep `/content/images/` URLs.
  The adapter's `serve()` hands those to Ghost's `LocalImagesStorage`
  (`core/server/adapters/storage/LocalImagesStorage.js`, whose export shape
  differs between versions), so enabling Cloudinary on an existing site does
  not break old posts. Recheck that path when upgrading Ghost.
- Railway logging remains stdout-only through generated production config.

Do not overwrite user content, database exports, `.env`, or generated
`config.production.json`.

## Core update procedure

1. Work on `staging`. Require a clean worktree and note whether it is ahead of
   its remote before making changes. Do not rewrite or discard existing commits.
2. Read the official Ghost release notes and compare upstream tags from the
   current version through the target version. Pay particular attention to Node,
   MySQL, migrations, configuration, boot, and adapter-loading changes.
3. Download both official standalone artifacts:

   ```powershell
   npm pack ghost@<current> --pack-destination .tmp-ghost-update
   npm pack ghost@<target> --pack-destination .tmp-ghost-update
   ```

   Extract each tarball into its own directory with `tar -xzf ... --strip-components=1`.
4. Before updating, hash every file in the current-version artifact against the
   same relative path in the repository. Expected differences are only
   `package.json` and `pnpm-lock.yaml`. Stop and investigate any other modified or
   missing package-owned file; it may be an undocumented customization.
5. Treat the artifact file list as the ownership boundary:

   - Remove files present in the current artifact but absent from the target.
   - Copy every target-artifact file over the repository at the same relative path.
   - Do not mirror/delete the whole repository, because that would remove the
     Railway scripts, Cloudinary adapter, documentation, and other custom files.
   - Before copying, list target-artifact files that are absent from the current
     artifact but already tracked in the repository. These collide with
     boilerplate-owned files. Since 6.82 the artifact ships Ghost's own
     `README.md`, which must never replace this repository's README. `LICENSE`
     is Ghost's MIT license in both places and may be taken from the artifact.

6. Reapply the package customization:

   - Add `config:create`, `postinstall`, `prestart` (both scripts), and `start` under the one
     canonical `scripts` object in `package.json`. Some Ghost packages contain an
     empty `scripts` object near the end; do not create a duplicate JSON key.
   - Add `cloudinary` and `dotenv` to `dependencies`, in alphabetical position.
     These two are ours, so bump them to their latest release when upgrading.
   - Update the version shown in `README.md`.
   - Review the Cloudinary adapter against the target `ghost-storage-base`
     exports and adapter manager. Ghost 6.54 and 6.82 use
     `const {StorageBase} = require('ghost-storage-base')`; Ghost 6.47 used the
     package's default CommonJS export. Adapters still load from
     `content/adapters` (since 6.82 the lookup lives in
     `bootstrap/adapters/adapter-paths.js`).
   - Check that every package the adapter `require`s is still a direct Ghost
     dependency: `ghost-storage-base`, `@tryghost/errors`, `@tryghost/debug`.
     Ghost drops dependencies between minors (6.82 dropped `node-fetch` and
     `sharp`), so the adapter uses Node built-ins such as global `fetch` where
     it can.

7. Run the package's pinned pnpm version and regenerate the lockfile:

   ```powershell
   $env:CI = 'true'
   corepack pnpm install
   ```

   Use the Node version required by `package.json`. Do not casually update
   dependencies beyond the versions in the official Ghost artifact.
8. Validate:

   - `npm run postinstall` succeeds and reports the config generator and adapter.
   - Requiring and constructing the Cloudinary adapter succeeds, it inherits from
     `StorageBase`, and it exposes `exists`, `save`, `serve`, `delete`, and `read`.
   - Boot Ghost against a disposable database, then confirm `/` and `/ghost/`
     both return HTTP 200.
   - Test the upgrade path, not only a fresh install: boot the current version
     from a `git worktree` of `HEAD` on the disposable database, create an
     owner, upload an image and publish a post, then boot the target version on
     the same database and confirm migrations run, the owner can log in, and
     the post and image still resolve. Then reset the database and test a fresh
     install with the legacy `npm run postinstall && npm run start` command.
   - Scripted admin logins need `security__staffDeviceVerification=false` in the
     server's environment (test only). Without it, Ghost 6 returns 201 for the
     login but the session stays unverified. Send admin API calls with
     `node:http`; Ghost rejects the session cookie on requests made with Node's
     built-in `fetch`.
   - Boot once with a fake `CLOUDINARY_URL` and upload an image. A Cloudinary
     auth error from `cloudinary-storage/index.js` proves the adapter is loaded
     and wired; a load error means it is broken.
   - Ghost writes a pre-migration JSON backup to `content/data/` when it
     migrates. Delete only the backup and images your test created.
   - Prefer a disposable MySQL instance because Railway production uses MySQL
  (the template's database service runs `mysql:9`).
     A development SQLite boot is a useful fallback but does not replace the
     final Railway/MySQL staging check.
   - If Docker is available, use a uniquely named temporary container and remove
     only that exact container after testing.
   - Run `git diff --check`, inspect `git diff --stat`, and verify package-owned
     files match the target artifact except `package.json` and `pnpm-lock.yaml`.
     If `diff --check` reports whitespace copied verbatim from the official
     artifact, record it rather than silently diverging from the artifact.
   - Confirm all customization files listed above still exist.

9. Remove only the known `.tmp-ghost-update` test/download directory, review the
   final diff, and commit the core upgrade separately from unrelated work.
10. Deploy the `staging` branch to Railway. Verify migrations complete, `/` and
    `/ghost/` return 200, logs remain on stdout, Cloudinary image upload/read/delete
    works, and an existing site's media/files still resolve. Do not promote to
    `master` until this passes.

## Railway build notes

- Railpack reads `engines.node` but keeps only the major version of the first
  caret range: `^22.23.5 || ^24.22.3 || ^26.13.1` resolves to the latest Node 22.
  The compound range therefore needs no pin. Recheck this if upstream reorders
  the range or drops the caret.
- pnpm comes from the `packageManager` field through Mise, not Corepack.
  Confirm the pnpm version in the staging build log.

## Known 6.54 to 6.82 notes

- Node engines became `^22.23.5 || ^24.22.3 || ^26.13.1`; pnpm 11.15.1 became 12.26.0.
- The package was restructured: new `bootstrap/`, `shared/`, `scripts/` and
  `patches/` trees; `ghost.js` removed; `MigratorConfig.js` became
  `MigratorConfig.mjs`; knex 2 became 3 and knex-migrator 5 became 6.
- `node-fetch`, `sharp` and `image-size` 1.x left the dependency set (image-size
  is now 2.x). The adapter's unused RetinaJS plugin was removed rather than
  ported, because nothing in the generated config could enable it.
- Migrations from 6.54 rebuild member metafield (custom field) tables and log
  that they discard `members_metafield_bindings` rows to make bindings
  site-wide. Back up production data before promotion.
- `patches/juice@11.1.1.patch` fails `git diff --check` with trailing
  whitespace. It is verbatim from the artifact; leave it.
- In a local test with `PUBLIC_URL=http://localhost:...`, 6.82 logs a non-fatal
  `IMAGE_SIZE_URL` error while sizing the default favicon. It does not appear on
  Railway with a public domain.
- The 6.54 to 6.82 upgrade was tested on Railway with MySQL 9 (`mysql:9`): the
  migrations, a seeded owner, post and image, and publishing from the new
  editor all passed.

## Known 6.47 to 6.54 notes

- The official runtime requirement moved from Node `^22.18.0` to `^22.23.1`.
- `ghost-storage-base` moved from 2.1.0 to 3.0.0 and changed its export shape.
- The target artifact intentionally has no development/test toolchain scripts or
  dev dependencies; do not restore the old upstream scripts blindly.
- Database migrations add member custom fields, automation tracking/indexes, and
  content-import permissions. Back up production data before promotion.
