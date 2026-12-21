# Meza changes for extension development (to do later)

Dec 21, 2026 · Richard Evans

Building and testing InPagePlots on the meza development VM needed several things that meza does not install or configure. They were done by hand on this VM. This note records them so that meza can do them on future VMs. None of this has been started; it is to be planned and approved before any work.

## Development tools

These would fit one optional role, off by default, switched on with one variable, following the pattern of the mwclient option (`m_install_mwclient`).

1. **Node.js LTS.** Installed by hand with `sudo dnf module install nodejs:24/common` from Rocky 8 AppStream. Needed for the ECharts build, ESLint, the message checker (banana-checker), QUnit and Playwright. Meza would need a variable for the stream and an equivalent for Debian.
2. **System libraries for headless Chromium.** On this VM only `at-spi2-atk` and `at-spi2-core` were missing and were installed with `dnf`. A more minimal install may also lack others Chromium needs: nss, mesa-libgbm, libxkbcommon, pango, alsa-lib, cups-libs. Playwright's own `install-deps` works only on Debian and Ubuntu, so meza would have to install these itself.
3. **Playwright and its headless Chromium.** Installed by hand with `npm install playwright && npx playwright install chromium`, which puts the browser in the user's `~/.cache/ms-playwright`. Meza could install a pinned version once into a shared folder set by `PLAYWRIGHT_BROWSERS_PATH`, so that `tests/e2e/walkthrough.mjs` runs without setup. The spec requires that walkthrough for every change and release.
4. **php-ast (`php-pecl-ast`).** Not installed. Phan still runs on the VM with its slower built-in parser, `MW_INSTALL_PATH=/opt/htdocs/mediawiki php -d memory_limit=4G vendor/bin/phan --allow-polyfill-parser`, but this was not known at first, and Phan failures reached CI. With php-ast installed, `composer phan` runs as it does in CI.
5. **Docker or Podman (optional).** Needed only for `make ci`, which runs the whole suite on several MediaWiki versions in containers, as GitHub Actions does. Without it, tests on the VM cover MediaWiki 1.43 only.

## Development workflow

6. **Loading an extension that is not yet on GitHub.** `MezaLocalExtensions.yml` needs a repository URL, so InPagePlots is loaded by a hand-written `postLocalSettings.d/InPagePlots.php` in both `/opt/conf-meza/public` and `/opt/.deploy-meza/public`. An option such as `local: true` on an entry, meaning "load what is already in `extensions/`, do not clone", would replace that.
7. **Ownership of a new extension folder.** Meza deploys extensions owned by `meza-ansible`, so the new folder had to be given to the developer with `chown` before work could start. The local option above could set the owner.
8. **PHP opcache in development.** Meza turns off `opcache.validate_timestamps`, so PHP-FPM must be reloaded (`sudo systemctl reload php-fpm`) after every PHP change before the web server sees it. A development-mode setting that turns it back on would remove that step. Production keeps it off.

## Found while testing, to be fixed separately

9. **Conflicting Cache-Control headers.** Meza's Apache templates, `src/roles/apache/templates/httpd.conf.j2` (line 426) and `src/roles/apache/templates/php-fpm-httpd.conf.j2` (line 427), set `Header set Cache-Control "max-age=3600, public, must-revalidate"` inside `<LocationMatch "/">`, so it applies to wiki pages too. MediaWiki sends its own `max-age=0`. Chrome followed MediaWiki's header in testing, but a browser or proxy that obeys the other could show a page, and its charts, up to an hour old. This matters for wikis with live operational data. It needs looking into: what the header was meant for (probably static files) and how to limit it to them.
10. **PHP 8.2 and the MediaWiki code-style checker.** The newest `mediawiki/mediawiki-codesniffer` (52.x) needs PHP 8.3, so InPagePlots uses 51.0.2. BasicImageEditor pins 45.0.0, which Composer now refuses because the PHP_CodeSniffer release it requires has a security advisory. That is a change in BasicImageEditor's `composer.json`, not in meza, but it affects any fresh VM.

## Already in place

- Composer, and MediaWiki core's PHPUnit, were already installed.
- The walkthrough's test pages are kept in `tests/e2e/pages/` in the extension. Loading them belongs in an import script in the extension, not in meza.
