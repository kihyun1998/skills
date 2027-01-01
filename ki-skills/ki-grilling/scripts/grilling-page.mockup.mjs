import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome, openChrome, until } from './grilling-page.chrome.mjs';

const WINDOWS = [1280, 390];
const SHOWN_PROBLEMS = 8;

const REFUSED = [
  [['html', 'head', 'body', 'meta', 'base', 'link'], 'the page puts it in a document of its own: give its <style> and its markup alone'],
  [['script'], 'no script runs in it: a press is a <details>, or a radio input or checkbox with its label'],
  [['a', 'area'], 'a link pressed there replaces the mock-up: draw it as a <span> or a <button>'],
  [['iframe', 'frame', 'object', 'embed', 'img', 'picture', 'video', 'audio'], 'nothing is loaded into it: draw it with CSS or an inline SVG'],
];

const listOf = (attributes, name) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attributes)?.slice(1).find((v) => v !== undefined);
const wordsOf = (value) => (value ?? '').split(/\s+/).filter(Boolean);

export function problemOf(text, { drawn, known }) {
  if (/prefers-color-scheme/i.test(text)) return 'asks for prefers-color-scheme, which the page\'s light and dark button does not change: use its colour variables, or light-dark()';
  if (/@import\b|url\((?!\s*["']?#)/i.test(text)) return 'loads something with url() or @import, and nothing is loaded into it: draw it with CSS or an inline SVG';
  const markup = text.replace(/<!--[\s\S]*?-->/g, '').replace(/(<style\b[^>]*>)[\s\S]*?<\/style\s*>/gi, '$1');
  const tags = [...markup.matchAll(/<([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)].map(([, name, attributes]) => ({ name: name.toLowerCase(), attributes }));
  const marked = new Set();
  for (const { name, attributes } of tags) {
    const why = REFUSED.find(([names]) => names.includes(name))?.[1];
    if (why) return `has a <${name}>: ${why}`;
    const handler = /\s(on[a-z]+)\s*=/i.exec(attributes.replace(/"[^"]*"|'[^']*'/g, '""'))?.[1];
    if (handler) return `has an ${handler} on a <${name}>: ${REFUSED[1][1]}`;
    const opens = wordsOf(listOf(attributes, 'data-open'));
    const changes = wordsOf(listOf(attributes, 'data-changes'));
    const unknown = [...opens, ...changes].find((key) => !known.includes(key));
    if (unknown !== undefined) return `marks ${unknown} on a <${name}>, which is no question of that screen`;
    if (opens.length && name !== 'details' && !(name === 'input' && /^(radio|checkbox)$/i.test(listOf(attributes, 'type') ?? ''))) return `has data-open on a <${name}>: it goes on what is pressed, a <details>, or a radio input or checkbox`;
    changes.forEach((key) => marked.add(key));
  }
  const unmarked = drawn.filter((key) => !marked.has(key));
  return unmarked.length ? `marks nothing that ${unmarked.join(', ')} changes: give each part a question changes data-changes="<its key>"` : null;
}

export const documentOf = (text, answers, colors) => `<!DOCTYPE html>
<html lang="ko" ${Object.entries(answers).map(([key, option]) => `data-${key}="${option}"`).join(' ')}>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<style>
${colors}
*,::before,::after{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 Pretendard,system-ui,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all}
button{font:inherit;color:inherit}
</style>
</head>
<body>
${text}
</body>
</html>`;

function inspectMockups(isWide) {
  const found = new Map();
  const note = (problem, where) => found.set(problem, { where: found.get(problem)?.where ?? where, times: (found.get(problem)?.times ?? 0) + 1 });

  const inspect = (ui) => {
    const frame = ui.querySelector('iframe');
    const doc = frame.contentDocument;
    const root = doc.documentElement;
    const width = frame.contentWindow.innerWidth;
    const height = frame.contentWindow.innerHeight;
    const written = doc.body.innerHTML;
    const everyHit = doc.createElement('style');
    everyHit.textContent = '*{pointer-events:auto!important}';
    doc.head.append(everyHit);

    let styles;
    const styleOf = (e) => {
      if (!styles.has(e)) styles.set(e, getComputedStyle(e));
      return styles.get(e);
    };
    const isSeen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const isSolid = (color) => Number(/^rgba\(.*,\s*([\d.]+)\)$|\/\s*([\d.]+)\)$/.exec(color)?.slice(1).find(Boolean) ?? 1) > 0.9;
    const isOpaque = (e) => isSolid(styleOf(e).backgroundColor) || styleOf(e).backgroundImage !== 'none';
    const moves = (style) => style.transform !== 'none' || style.translate !== 'none' || style.scale !== 'none' || style.rotate !== 'none' || style.filter !== 'none';
    const isClip = (e) => styleOf(e).display !== 'inline' && (styleOf(e).overflowX !== 'visible' || styleOf(e).overflowY !== 'visible');
    const clipsOf = (e) => {
      const clips = [];
      let position = styleOf(e).position;
      for (let p = e.parentElement; p && p !== doc.body && p !== root; p = p.parentElement) {
        const style = styleOf(p);
        if (!moves(style) && (position === 'fixed' || (position === 'absolute' && style.position === 'static'))) continue;
        position = style.position;
        if (isClip(p)) clips.push(p);
      }
      return clips;
    };
    const innerOf = (e) => {
      const r = e.getBoundingClientRect();
      const left = r.left + e.clientLeft;
      const top = r.top + e.clientTop;
      return { left, top, right: left + e.clientWidth, bottom: top + e.clientHeight };
    };
    const meet = (a, b) => ({ left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) });
    const isEmpty = (r) => r.right - r.left < 1 || r.bottom - r.top < 1;
    const shownBox = (e) => clipsOf(e).reduce((r, clip) => meet(r, innerOf(clip)), e.getBoundingClientRect());
    const isPast = (r, box) => ({ x: r.left < box.left - 1.5 || r.right > box.right + 1.5, y: r.top < box.top - 1.5 || r.bottom > box.bottom + 1.5 });
    const frameBox = { left: 0, top: 0, right: width, bottom: height };
    const nameOf = (e) => `<${e.localName}${e.classList.length ? ` class="${e.getAttribute('class')}"` : ''}>`;

    const linesOf = (text) => {
      const e = text.parentElement;
      const clips = [...(isClip(e) ? [e] : []), ...clipsOf(e)];
      const range = doc.createRange();
      range.selectNodeContents(text);
      const lines = [];
      for (const r of range.getClientRects()) {
        if (r.width < 1) continue;
        const spare = r.height * 0.2;
        let line = { left: r.left, right: r.right, top: r.top + spare, bottom: r.bottom - spare };
        let isCut = false;
        for (const clip of clips) {
          const box = innerOf(clip);
          if (box.right - box.left <= 1 || box.bottom - box.top <= 1) return { lines: [] };
          const past = isPast(line, box);
          const style = styleOf(clip);
          if ((past.x && style.overflowX !== 'scroll') || (past.y && !/auto|scroll/.test(style.overflowY))) isCut = true;
          line = meet(line, box);
          if (isCut || isEmpty(line)) break;
        }
        if (isCut) return { lines, problem: 'is cut' };
        if (isEmpty(line)) continue;
        const past = isPast(line, frameBox);
        if (past.x || past.y) return { lines, problem: 'runs off the frame' };
        lines.push(line);
      }
      return { lines };
    };

    const isScrolled = (e) => clipsOf(e).some((clip) => /auto|scroll/.test(styleOf(clip).overflowY) && clip.scrollHeight > clip.clientHeight + 1);
    const isHidden = (e, line) => [0.1, 0.5, 0.9].some((x) => {
      const stack = doc.elementsFromPoint(line.left + (line.right - line.left) * x, (line.top + line.bottom) / 2);
      return stack.slice(0, Math.max(0, stack.indexOf(e))).some((over) => !e.contains(over) && isOpaque(over));
    });

    const coveredAt = (e, x, y, isPart = (over) => e.contains(over)) => {
      const stack = doc.elementsFromPoint(x, y);
      const at = stack.indexOf(e);
      return at < 0 || stack.slice(0, at).some((over) => !isPart(over) && isOpaque(over));
    };

    const measure = ({ press, isPressed = Boolean(press) } = {}) => {
      styles = new Map();
      doc.getAnimations().forEach((a) => (a.effect.getComputedTiming().endTime === Infinity ? a.cancel() : a.finish()));
      const where = `${[...root.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `${a.name}="${a.value}"`).join(' ')}, ${width} px wide${press ? `, after a press on ${press}` : ''}`;
      const shown = [...doc.body.querySelectorAll('*')].filter((e) => e.localName !== 'style' && isSeen(e));
      const texts = [];
      for (const e of shown) {
        const isTypedIn = e.localName === 'textarea' || (e.localName === 'input' && !/^(radio|checkbox|range|color)$/.test(e.type));
        if (isTypedIn && e.scrollWidth > e.clientWidth + 1) note(`${nameOf(e)} cuts its text`, where);
        for (const text of e.childNodes) {
          const said = text.nodeType === 3 && text.data.trim().replace(/\s+/g, ' ').slice(0, 24);
          if (!said) continue;
          const { lines, problem } = linesOf(text);
          if (problem) note(`"${said}" ${problem}`, where);
          else if (!isPressed && !isScrolled(e) && lines.some((line) => isHidden(e, line))) note(`"${said}" is covered`, where);
          else texts.push({ e, said, lines });
        }
        const isDrawn = isOpaque(e) || /^(svg|input|button|select|textarea)$/.test(e.localName) || ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(styleOf(e)[`border${side}Width`]) > 0);
        if (!isDrawn || e.ownerSVGElement || !e.getBoundingClientRect().width) continue;
        const box = shownBox(e);
        const past = isPast(box, frameBox);
        if (!isEmpty(box) && (past.x || past.y)) note(`${nameOf(e)} runs off the frame`, where);
      }
      texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => {
        for (const one of a.lines) {
          for (const other of b.lines) {
            const both = meet(one, other);
            if (both.right - both.left < 2 || both.bottom - both.top < 2) continue;
            const x = (both.left + both.right) / 2;
            const y = (both.top + both.bottom) / 2;
            if (!coveredAt(a.e, x, y) && !coveredAt(b.e, x, y)) note(`"${a.said}" and "${b.said}" overlap`, where);
          }
        }
      }));
      return { shown, where };
    };

    const isInSight = (e, key) => {
      const isPart = (over) => e.contains(over) && over.closest('[data-changes]').matches(`[data-changes~="${key}"]`);
      if (!isSeen(e)) return false;
      const box = meet(shownBox(e), frameBox);
      if (isEmpty(box)) return false;
      return [0.1, 0.5, 0.9].some((x) => [0.1, 0.5, 0.9].some((y) => !coveredAt(e, box.left + (box.right - box.left) * x, box.top + (box.bottom - box.top) * y, isPart)));
    };
    const LOOK = ['color', 'font', 'letterSpacing', 'textDecoration', 'textAlign', 'backgroundColor', 'backgroundImage', 'backgroundPosition', 'backgroundSize', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'borderRadius', 'boxShadow', 'opacity', 'transform', 'rotate', 'filter', 'clipPath', 'zIndex', 'fill', 'stroke', 'strokeWidth', 'strokeDasharray', 'd', 'content', 'width', 'height'];
    const wordsIn = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).map((text) => {
      const range = doc.createRange();
      range.selectNodeContents(text);
      const { x, y } = range.getBoundingClientRect();
      return [text.data, x, y].join();
    });
    const lookOf = (shown) => shown.map((e) => {
      const r = e.getBoundingClientRect();
      const drawn = [null, '::before', '::after'].map((part) => { const style = part ? getComputedStyle(e, part) : styleOf(e); return part && style.content === 'none' ? '' : LOOK.map((name) => style[name]).join(); });
      return [e.localName, r.x, r.y, ...wordsIn(e), ...drawn].join();
    }).join('\n');

    const groups = [...ui.querySelectorAll('.ops')].map((ops) => ({ key: ops.dataset.key, options: [...ops.children] }));
    const combinations = groups.reduce((all, { options }) => all.flatMap((c) => options.map((_, i) => [...c, i])), [[]]);
    const choose = (combination, last) => {
      groups.forEach(({ options }, i) => { if (i !== last && options[combination[i]].getAttribute('aria-pressed') !== 'true') options[combination[i]].click(); });
      groups[last]?.options[combination[last]].click();
    };
    measure();
    groups.forEach(({ key }, at) => {
      const looks = new Map();
      for (const combination of combinations) {
        choose(combination, at);
        const { shown, where } = measure({ isPressed: doc.querySelector(`[data-open~="${key}"]`) !== null });
        if (!shown.some((e) => e.matches(`[data-changes~="${key}"]`) && isInSight(e, key))) note(`nothing marked data-changes="${key}" is seen once ${key} is chosen`, where);
        if (!isWide) continue;
        const others = combination.toSpliced(at, 1).join();
        const look = lookOf(shown);
        const same = looks.get(others)?.find((l) => l.look === look);
        if (same) note(`options ${same.option} and ${combination[at] + 1} of ${key} look the same`, where);
        looks.set(others, [...(looks.get(others) ?? []), { look, option: combination[at] + 1 }]);
      }
    });
    const PRESSED = 'summary, input[type=radio], input[type=checkbox]';
    for (const combination of combinations) {
      choose(combination, groups.length - 1);
      doc.body.innerHTML = written;
      measure();
      const count = doc.body.querySelectorAll(PRESSED).length;
      for (let i = 0; i < count; i += 1) {
        doc.body.innerHTML = written;
        const pressed = doc.body.querySelectorAll(PRESSED)[i];
        pressed.click();
        measure({ press: pressed.id ? `#${pressed.id}` : `${nameOf(pressed)} ${i + 1}` });
      }
    }
  };

  document.querySelectorAll('.ui').forEach(inspect);
  return [...found].map(([problem, { where, times }]) => ({ problem, where, times }));
}

function removeForGood(folder) {
  const pause = new Int32Array(new SharedArrayBuffer(4));
  for (let tries = 0; tries < 40 && existsSync(folder); tries += 1) {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    Atomics.wait(pause, 0, 0, 50);
  }
}

export async function checkMockups(html) {
  const chrome = findChrome();
  if (!chrome) return { unchecked: 'no Chrome, Chromium or Edge in its usual place' };
  const folder = mkdtempSync(join(tmpdir(), 'grilling-mockup-'));
  const signals = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };
  const leave = (signal) => process.exit(signals[signal]);
  const clear = () => removeForGood(folder);
  process.on('exit', clear);
  for (const signal of Object.keys(signals)) process.on(signal, leave);
  let browser;
  try {
    const page = join(folder, 'page.html');
    const profile = join(folder, 'profile');
    writeFileSync(page, html, { mode: 0o600 });
    mkdirSync(profile);
    browser = await openChrome(chrome, profile);
    const problems = [];
    for (const width of WINDOWS) {
      await browser.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
      await browser.send('Page.navigate', { url: pathToFileURL(page).href });
      await until(() => browser.js('location.protocol === "file:" && document.readyState === "complete" && document.querySelector("iframe") !== null'), 'the page');
      problems.push(...await browser.js(`(${inspectMockups})(${width === WINDOWS[0]})`));
    }
    return { problems: problems.slice(0, SHOWN_PROBLEMS).map(({ problem, where, times }) => `- ${problem}: ${where}${times > 1 ? `, and ${times - 1} more like it` : ''}`), left: Math.max(0, problems.length - SHOWN_PROBLEMS) };
  } catch (err) {
    return { unchecked: err.message };
  } finally {
    await browser?.close();
    clear();
    process.off('exit', clear);
    for (const signal of Object.keys(signals)) process.off(signal, leave);
  }
}
