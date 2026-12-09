// Builds the legacy kiosk panel for Firefox 68 (the last Firefox for Android 4.x).
//
// Source:  android/app/src/main/assets/www
// Output:  www-legacy/
//
// The output is a single classic <script defer> bundle (no ES modules), one CSS file with
// transitions/keyframes/shadows stripped, and only the English locale strings. The agent
// serves this directory at /kiosk over plain HTTP; see Program.cs and RequestGate.cs.

import { build, transform } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const src = path.join(root, 'android', 'app', 'src', 'main', 'assets', 'www');
const out = path.join(root, 'www-legacy');

const CSS_FILES = [
  'style.css',
  'controls.css',
  'appearance.css',
  'theme-instrument.css',
  'theme-terminal.css',
];

// Firefox 68's regex engine has no Unicode property escapes. One \p{...} in a regex literal is a
// parse-time SyntaxError for the whole bundle, and esbuild does not rewrite regex syntax even with
// target: firefox68. These are the only three classes the panel uses, as escaped code-point ranges.
const REGEX_CLASSES = {
  L:
    'A-Za-z\\u00AA\\u00B5\\u00BA\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF' +
    '\\u0370-\\u1FFF\\u2C00-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFEF',
  N:
    '0-9\\u00B2\\u00B3\\u00B9\\u00BC-\\u00BE\\u0660-\\u0669' +
    '\\u06F0-\\u06F9\\u0966-\\u096F\\uFF10-\\uFF19',
  M:
    '\\u0300-\\u036F\\u0483-\\u0489\\u0591-\\u05BD\\u0610-\\u061A\\u064B-\\u065F' +
    '\\u0670\\u06D6-\\u06ED\\u0900-\\u0903\\u093A-\\u094F\\u0951-\\u0957' +
    '\\u0962-\\u0963\\u20D0-\\u20F0\\uFE00-\\uFE0F',
};

/** Visually reports a fatal panel error. ES5 only, and inline in <head>, so a kiosk.js parse error cannot hide it. */
const ERROR_OVERLAY = String.raw`  <script>
  // ES5 only. This runs before kiosk.js: a syntax error in the bundle must still be visible on the tablet.
  (function () {
    var box = null;

    function ensureBox() {
      if (box) return box;
      box = document.getElementById('pbKioskError');
      if (!box) {
        box = document.createElement('div');
        box.id = 'pbKioskError';
        box.setAttribute('role', 'alert');
        box.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;max-height:75vh;overflow:auto;padding:12px 14px;background:#b00020;color:#fff;border-bottom:3px solid #ffeb3b;font:14px/1.4 monospace;white-space:pre-wrap;word-break:break-word;text-align:left;';
        (document.body || document.documentElement).appendChild(box);
      }
      return box;
    }

    window.__pbKioskError = function (message, source, line, column, error) {
      try {
        var text = 'PhoneBox kiosk JavaScript error\n\n' + (message || 'Unknown error');
        if (source || line) {
          text += '\n' + (source || 'inline script');
          if (line) text += ':' + line + (column ? ':' + column : '');
        }
        if (error && error.stack) text += '\n\n' + error.stack;
        ensureBox().textContent = text;
      } catch (ignored) {
        try { alert('PhoneBox kiosk JavaScript error: ' + message); } catch (ignored2) {}
      }
    };

    window.onerror = function (message, source, line, column, error) {
      window.__pbKioskError(message, source, line, column, error);
      return false;
    };

    window.addEventListener('error', function (event) {
      if (!event) return;
      // A failed script or stylesheet load reports the element instead of a message. Ignore image/audio
      // failures: widgets load remote artwork and must not cover the screen with red banners.
      if (event.target && event.target !== window && event.target.tagName) {
        var tag = String(event.target.tagName).toUpperCase();
        if (tag === 'SCRIPT' || tag === 'LINK') {
          var url = event.target.src || event.target.href || '';
          window.__pbKioskError('Failed to load ' + tag.toLowerCase() + (url ? ': ' + url : ''), url, 0, 0, null);
        }
        return;
      }
      window.__pbKioskError(event.message, event.filename, event.lineno, event.colno, event.error);
    }, true);

    window.addEventListener('unhandledrejection', function (event) {
      var reason = event && event.reason;
      window.__pbKioskError('Unhandled promise rejection: ' + ((reason && (reason.message || reason)) || String(reason)), '', 0, 0, reason);
    });
  })();
</script>`;

function log(...args) {
  console.log('[legacy-panel]', ...args);
}

/**
 * Replaces \p{L}, \p{N} and \p{M} with code-point ranges Firefox 68 can parse. A single backslash is
 * a regex literal; two backslashes sit inside a string passed to new RegExp(), so the escapes must
 * be doubled there to survive string parsing.
 */
function downlevelUnicodeProperties(code) {
  let count = 0;
  const rewritten = code.replace(/(\\+)p\{([LNM])\}/g, (whole, slashes, name) => {
    if (slashes.length === 1) {
      count++;
      return REGEX_CLASSES[name];
    }
    if (slashes.length === 2) {
      count++;
      return REGEX_CLASSES[name].replace(/\\/g, '\\\\');
    }
    throw new Error(`unexpected backslash run before Unicode property escape: ${JSON.stringify(whole)}`);
  });

  const survived = rewritten.match(/\\+[pP]\{[^}]*\}/);
  if (survived) {
    throw new Error(`Unicode property escape survived the build: ${survived[0]}`);
  }
  log(`downlevelled ${count} Unicode property escapes for Firefox 68`);
  return rewritten;
}

/**
 * The panel loads 40 locale-*.js files (about 6 MB in total), all of them for every language.
 * A kiosk is English-only, so evaluate them in the order index.html loads them and keep the English entries.
 * Later packs (locale-zz-*) call pbNightMerge from locale-zz-night.js, so the order matters.
 */
function readEnglishLocales() {
  const merged = { en: { strings: {}, catalog: {} } };
  const onDisk = fs.readdirSync(src).filter((f) => /^locale-.+\.js$/i.test(f));
  const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
  const ordered = [...html.matchAll(/<script\b[^>]*\bsrc=["'](locale-[^"']+\.js)["']/gi)].map((m) => m[1]);
  const files = ordered.filter((f) => onDisk.includes(f));
  for (const file of onDisk) if (!files.includes(file)) files.push(file);

  // The fallback matches locale-zz-night.js (a shallow merge of strings/catalog/panel per language), for any pack
  // that runs before it or when the source order changes.
  const nightMerge = (prev, extra) => {
    const next = { ...prev };
    for (const [lang, pack] of Object.entries(extra || {})) {
      const old = next[lang] || {};
      next[lang] = {
        ...old,
        ...(pack.strings && { strings: { ...old.strings, ...pack.strings } }),
        ...(pack.catalog && { catalog: { ...old.catalog, ...pack.catalog } }),
        ...(pack.panel && { panel: { ...old.panel, ...pack.panel } }),
      };
    }
    return next;
  };

  const sandbox = { window: {}, pbNightMerge: nightMerge };
  vm.createContext(sandbox);
  for (const file of files) {
    try {
      vm.runInContext(fs.readFileSync(path.join(src, file), 'utf8'), sandbox, {
        filename: file,
        timeout: 10_000,
      });
      const en = sandbox.window.PhoneBoxLocaleData && sandbox.window.PhoneBoxLocaleData.en;
      if (!en) continue;
      if (en.strings) Object.assign(merged.en.strings, en.strings);
      if (en.catalog) Object.assign(merged.en.catalog, en.catalog);
      if (en.panel) Object.assign((merged.en.panel ||= {}), en.panel);
    } catch (e) {
      log(`skipped ${file}: ${e.message}`);
    }
  }
  const count = Object.keys(merged.en.strings).length + Object.keys(merged.en.catalog).length;
  log(`English locale strings: ${count}`);
  return merged;
}

/** Removes @keyframes/@-webkit-keyframes blocks, including their nested percentage blocks. */
function removeKeyframes(css) {
  const re = /@(?:-(?:webkit|moz|o|ms)-)?keyframes\b/gi;
  let result = '';
  let last = 0;
  let match;
  while ((match = re.exec(css))) {
    const brace = css.indexOf('{', match.index);
    if (brace < 0) break;
    let depth = 0;
    let end = -1;
    for (let i = brace; i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
    if (end < 0) break;
    result += css.slice(last, match.index);
    last = end;
    re.lastIndex = end;
  }
  return result + css.slice(last);
}

/** Drops the properties that make an old GPU composite layers. */
function stripMotion(css) {
  css = removeKeyframes(css);
  const vendor = '(?:-(?:webkit|moz|o|ms)-)?';
  const props = vendor + '(?:transition(?:-[a-z-]+)?|animation(?:-[a-z-]+)?|box-shadow|text-shadow|backdrop-filter|will-change|scroll-behavior)';
  css = css.replace(new RegExp(`([;{])${props}\\s*:[^;{}]*`, 'gi'), '$1');
  return css
    .replace(/;\s*;/g, ';')
    .replace(/\{\s*;/g, '{')
    .replace(/;\s*\}/g, '}');
}

async function main() {
  const indexPath = path.join(src, 'index.html');
  if (!fs.existsSync(indexPath)) throw new Error(`panel source not found: ${indexPath}`);

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  const locale = readEnglishLocales();
  const shim = fs.readFileSync(path.join(here, 'kiosk-shim.js'), 'utf8');
  const banner =
    '/* PhoneBox legacy kiosk. Generated by tools/legacy-panel/build.mjs. */\n' +
    'window.PhoneBoxLocaleData=' + JSON.stringify(locale) + ';\n' +
    shim;

  // Patch cq-units.js so --pb-cqmin / --pb-cqmax are computed in JS instead of CSS min()/max() (Firefox 75+).
  const cqUnitsPlugin = {
    name: 'legacy-cq-units',
    setup(pluginBuild) {
      pluginBuild.onLoad({ filter: /[\\/]cq-units\.js$/ }, async (args) => {
        let code = await fs.promises.readFile(args.path, 'utf8');
        code = code.replace(
          "return sel + ' > *,' + sel + '::before,' + sel + '::after{--pb-cqw:' + w + ';' + (inline ? '' : '--pb-cqh:' + h + ';')\n      + '--pb-cqmin:min(' + w + ',' + h + ');--pb-cqmax:max(' + w + ',' + h + ')}';",
          "var cmn = inline ? w : 'var(--pb-cmn' + depth + ')'; var cmx = inline ? w : 'var(--pb-cmx' + depth + ')';\n" +
          "    return sel + ' > *,' + sel + '::before,' + sel + '::after{--pb-cqw:' + w + ';' + (inline ? '' : '--pb-cqh:' + h + ';')\n" +
          "      + '--pb-cqmin:' + cmn + ';--pb-cqmax:' + cmx + '}';"
        );
        code = code.replace(
          "el.style.setProperty('--pb-cw' + depth, rect.width / 100 + 'px');\n          el.style.setProperty('--pb-ch' + depth, rect.height / 100 + 'px');",
          "el.style.setProperty('--pb-cw' + depth, rect.width / 100 + 'px');\n          el.style.setProperty('--pb-ch' + depth, rect.height / 100 + 'px');\n          el.style.setProperty('--pb-cmn' + depth, Math.min(rect.width, rect.height) / 100 + 'px');\n          el.style.setProperty('--pb-cmx' + depth, Math.max(rect.width, rect.height) / 100 + 'px');"
        );
        return { contents: code, loader: 'js' };
      });
    },
  };

  // One classic IIFE, no import/export left, no type="module" in the generated HTML.
  await build({
    stdin: {
      contents: [
        "import './compat.js';",
        "import './cq-units.js';",
        "import './i18n.js';",
        "import './main.js';",
      ].join('\n'),
      resolveDir: src,
      sourcefile: 'kiosk-entry.js',
      loader: 'js',
    },
    plugins: [cqUnitsPlugin],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['firefox68'],
    minify: true,
    legalComments: 'none',
    sourcemap: false,
    outfile: path.join(out, 'kiosk.js'),
    banner: { js: banner },
    logLevel: 'info',
  });

  // esbuild lowers \p{...}? No: regex syntax is passed through untouched. Rewrite it here.
  const bundlePath = path.join(out, 'kiosk.js');
  fs.writeFileSync(bundlePath, downlevelUnicodeProperties(fs.readFileSync(bundlePath, 'utf8')));

  // CSS: concatenate in the same order as index.html, minify, then remove motion.
  const css = CSS_FILES.map((file) => fs.readFileSync(path.join(src, file), 'utf8')).join('\n');
  const minified = await transform(css, { loader: 'css', minify: true, target: ['firefox68'] });
  const staticCss = stripMotion(minified.code) + `
/* Hardware kill switch: the Galaxy Tab 2 has a 1 GHz dual-core CPU and 1 GB RAM. */
*,*::before,*::after{transition:none!important;animation:none!important;box-shadow:none!important;text-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;will-change:auto!important;scroll-behavior:auto!important}
/* main.js fades the pager for 320 ms around a page change; with transitions gone that was a blank, blurred flash. */
#pager.fade{opacity:1!important;filter:none!important;transform:none!important}
/* Firefox 68 CSS fallbacks for min()/max()/clamp() (FF75+), aspect-ratio (FF89+), cq units and color-mix() (FF113+).
   Audited against android/app/src/main/assets/www/style.css for the 1024x600 Galaxy Tab 2. Values are fixed pixels
   (no min()/max()/clamp()/color-mix()) that match the native app's rendered proportions at tablet size. */
@supports not (width:min(1px,2px)){
  :root{--pad-l:12px;--pad-r:12px}
  *,*::before,*::after{transition:none!important;animation:none!important;box-shadow:none!important;will-change:auto!important}
  html,body,.page{height:var(--vp-h,471px)!important;max-height:var(--vp-h,471px)!important;overflow:hidden!important}
  #pager{height:var(--vp-h,471px)!important;max-height:var(--vp-h,471px)!important;overflow-x:auto!important;overflow-y:hidden!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-x pan-y!important}
  .radio-carousel-track{overflow-x:auto!important;overflow-y:hidden!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-x pan-y!important}
  .s-list,.ps-list,.sl-grid,.st-list,.mq-list,.cl-list,.push-list,.inbox,.ws-list,.fd-list,.dk-list,.ru-list,.ly-list,.ls-list,.cb-list,.deck-list,.deck-actions,.radio-grid{min-height:0!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch!important}
  .page{padding:8px 12px 16px 12px!important}
  .grid{gap:10px 12px!important}
  .card,.w-media,.w-stat,.key{border-radius:10px!important;border:1px solid rgba(255,255,255,.12)!important;box-shadow:none!important;will-change:auto!important}
  .clock{font-size:74px!important;line-height:1!important}
  html.is-fullscreen .clock{font-size:86px!important}
  .clock .sec{font-size:24px!important}
  .clock .ap{font-size:20px}
  .date{font-size:14px!important}
  .status{font-size:11.5px}
  .status .qm{display:inline-flex;align-items:center;flex-shrink:0}
  .wx{gap:8px;margin-top:6px}
  .wx-icon,.wx-temp{font-size:26px!important}
  .wx-meta{font-size:12px}
  .w-weather{padding:0 12px}
  .w-weather .wx-icon,.w-weather .wx-temp{font-size:30px!important}
  .w-weather .wx-meta{font-size:12px}
  .w-forecast{padding:8px 11px!important}
  .fc-i{font-size:12px!important}
  .fc.vert{row-gap:2px!important}
  .fc.vert .fc-ic{font-size:15px!important}
  .w-stat{padding:8px 10px}
  .t-label{font-size:11px!important}
  .t-val b{font-size:30px!important}
  .t-val small{font-size:13px!important}
  .t-sub{font-size:12px!important}
  .s-main b{font-size:26px!important}
  .s-main .multi b{font-size:16px!important}
  .gd-big b{font-size:26px!important}
  .w-media{padding:10px 12px!important;gap:4px}
  .m-top{gap:10px}
  .m-app{font-size:11px!important}
  .m-title{font-size:18px!important;line-height:1.2!important}
  .m-artist{font-size:13px!important}
  .deck-grid{gap:8px!important}
  .key .k-icon{font-size:24px!important}
  .key .k-icon.k-icon-img img{width:26px!important;height:26px!important}
  .key .k-label{font-size:12.5px!important}
  .w-button .key .k-icon{font-size:34px!important}
  .w-button .key .k-label{font-size:14px!important}
  .w-steam-library{padding:8px 12px!important}
  .sl-grid{grid-template-columns:repeat(auto-fill,minmax(88px,1fr))!important;gap:8px!important}
  .sl-cover{height:122px!important;border-radius:8px!important}
  .sl-initials{font-size:22px!important}
  #dots .dot{width:20px}
  #navCard{max-width:94vw}
  .g-dial{height:110px;width:110px}
  .art-wrap,.art{display:block!important;width:96px!important;height:96px!important;flex:0 0 96px!important;border-radius:10px!important;overflow:hidden!important}
  html.is-fullscreen .art-wrap,html.is-fullscreen .art{width:112px!important;height:112px!important;flex:0 0 112px!important}
  .art-wrap img{display:block!important;width:100%!important;height:100%!important;object-fit:cover!important}
  .br-ball{width:110px;height:110px}
  .analog{width:130px;height:130px}
  .q-card{padding:8px 12px!important}
  .q-dial{width:120px!important;height:120px!important}
  .q-rings-grid .q-dial{width:82px!important;height:82px!important}
  .pgb{grid-template-columns:repeat(auto-fit,minmax(56px,1fr))}
}
@supports not (color:color-mix(in srgb,red 50%,white)){
  #dots i.on,#dots.pagebar .dot.on{background:var(--accent,#fff)}
}
`;
  fs.writeFileSync(path.join(out, 'kiosk.css'), staticCss);

  fs.cpSync(path.join(src, 'fonts'), path.join(out, 'fonts'), { recursive: true });

  // Keep the panel's DOM (main.js expects these ids), but replace every script and stylesheet link.
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>\s*/gi, '');
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>\s*/gi, '');

  // Injected after the strip above (otherwise it would be removed) and before the stylesheet and bundle.
  if (!html.includes('__pbKioskError')) {
    const charsetMeta = /<meta\b[^>]*\bcharset=["'][^"']*["'][^>]*>/i;
    if (charsetMeta.test(html)) html = html.replace(charsetMeta, (meta) => meta + '\n' + ERROR_OVERLAY);
    else html = html.replace(/<head\b[^>]*>/i, (head) => head + '\n' + ERROR_OVERLAY);
  }

  const cacheBust = Date.now();
  html = html.replace(/<\/head>/i, `  <link rel="stylesheet" href="/kiosk/kiosk.css?v=${cacheBust}">\n</head>`);
  html = html.replace(/<\/body>/i, `  <script defer src="/kiosk/kiosk.js?v=${cacheBust}"></script>\n</body>`);

  const overlayAt = html.indexOf('__pbKioskError');
  const cssAt = html.indexOf('href="/kiosk/kiosk.css');
  const scriptAt = html.indexOf('src="/kiosk/kiosk.js');
  if (overlayAt < 0 || cssAt < 0 || scriptAt < 0 || overlayAt > cssAt || overlayAt > scriptAt) {
    throw new Error('error overlay is missing or does not precede kiosk.css/kiosk.js in index.html');
  }
  fs.writeFileSync(path.join(out, 'index.html'), html);

  const bundleBytes = fs.statSync(path.join(out, 'kiosk.js')).size;
  const cssBytes = fs.statSync(path.join(out, 'kiosk.css')).size;
  log(`wrote ${path.relative(root, out)}/kiosk.js (${(bundleBytes / 1024 / 1024).toFixed(2)} MB)`);
  log(`wrote ${path.relative(root, out)}/kiosk.css (${(cssBytes / 1024).toFixed(0)} KB)`);
  log('index.html has one defer script and one stylesheet');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
