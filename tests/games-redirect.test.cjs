const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(resolve(__dirname, '../games-redirect.user.js'), 'utf8');
const matches = [...source.matchAll(/^\/\/ @match\s+(https:\/\/[^/]+)(\/\S*)$/gm)];
const local = 'http://127.0.0.1:8765';
const health = `${local}/game3-health`;
const catalogue = `${local}/game3-catalogue.html`;
const ok = { status: 200, finalUrl: health, responseText: 'game3-local-catalogue-v1' };
const game = 'https://yandex.ru/games/app/tikhii-otskok-597546';

function browserTab(href, options = {}) {
  const requests = [], redirects = [], listeners = new Map();
  const location = {
    get href() { return href; },
    get hostname() { return new URL(href).hostname; },
    replace(destination) { redirects.push(destination); },
  };
  const window = { location, navigation: { addEventListener: (name, handler) => listeners.set(name, handler) } };
  window.top = options.iframe ? {} : window;
  runInNewContext(source, { window, document: { referrer: options.referrer || '' }, URL, URLSearchParams,
    GM_xmlhttpRequest: request => requests.push(request) });
  return { requests, redirects, move(url) { href = url; listeners.get('currententrychange')?.(); } };
}

const newSites = [
  'https://vk.com/games', 'https://m.vk.ru/games', 'https://ok.ru/games', 'https://minigames.mail.ru/',
  'https://igroutka.ru/', 'https://www.min2win.ru/', 'https://ru.sgames.org/', 'https://razlozhi.ru/patience-spider',
  'https://poki.com/ru/g/red-ball-4', 'https://www.crazygames.com/ru/game/minecraft-classic',
  'https://ru.y8.com/categories/driving_racing', 'https://www.roblox.com/charts',
  'https://www.roblox.com/games/123456/Example', 'https://eaglercraft.com/play',
  'https://classic.minecraft.net/', 'https://bloxd.io/', 'https://miniblox.io/',
];

test('new destinations have metadata coverage and open only the local catalogue', () => {
  for (const url of newSites) {
    const { origin, pathname } = new URL(url);
    assert.ok(matches.some(([, host, path]) => host === origin && pathname.startsWith(path.slice(0, -1))), url);
    const tab = browserTab(url);
    assert.equal(tab.requests.length, 1, url);
    assert.equal(tab.requests[0].url, health);
    assert.equal(tab.requests[0].anonymous, true);
    tab.requests[0].onload(ok);
    assert.deepEqual(tab.redirects, [`${catalogue}#catalog`], url);
  }
});

test('games, profiles, payment, ad, session and unrelated routes stay untouched', () => {
  for (const url of [game, 'https://yandex.ru/games/#app=597546', 'https://yandex.ru/games/#/preroll?ad=1',
    'https://vk.com/im', 'https://vk.com/games-settings', 'https://ok.ru/game/vk_app123', 'https://ok.ru/profile/1',
    'https://www.roblox.com/login', 'https://www.roblox.com/transactions', 'https://www.roblox.com/catalog/123',
    'https://www.roblox.com/games/start?placeId=123', 'https://www.roblox.com/games/123/Test?privateServerLinkCode=hello',
    'https://www.roblox.com/share?code=hello', 'https://www.roblox.com/games/123/Test?adBreak=1',
    'https://eaglercraft.com/play/1.8.8', 'https://bloxd.io/?lobby=friends', 'https://classic.minecraft.net/?join=abc',
    'https://poki.com/ads', 'https://poki.com/ru/g/red-ball-4?token=abc', 'https://poki.com/ru/g/red-ball-4#preroll',
    'https://poki.com.evil.invalid/', 'https://www.crazygames.com:444/ru', 'http://poki.com/ru',
  ]) assert.equal(browserTab(url).requests.length, 0, url);
  assert.equal(browserTab('https://poki.com/ru', { iframe: true }).requests.length, 0);
  assert.equal(browserTab('https://yandex.ru/games/catalog', { referrer: game }).requests.length, 0);
});

test('does not take over an external session or redirect with an invalid health response', () => {
  const avatar = browserTab('https://www.roblox.com/catalog/123');
  avatar.move('https://www.roblox.com/home');
  assert.equal(avatar.requests.length, 0);
  const launcher = browserTab('https://www.roblox.com/home');
  launcher.move('https://www.roblox.com/games/start');
  launcher.requests[0].onload(ok);
  assert.deepEqual(launcher.redirects, []);
  const poki = browserTab('https://poki.com/ru');
  poki.requests[0].onload({ ...ok, status: 503 });
  poki.requests[0].onload({ ...ok, responseText: 'other service' });
  poki.requests[0].onload({ ...ok, finalUrl: 'https://example.org' });
  assert.deepEqual(poki.redirects, []);
});

test('Yandex route mapping and protection after entering the game still work', () => {
  const tab = browserTab('https://yandex.ru/games/search?q=a%26b');
  tab.requests[0].onload(ok);
  assert.deepEqual(tab.redirects, [`${catalogue}#search/a%26b`]);
  const concurrent = browserTab('https://yandex.ru/games/');
  concurrent.move('https://yandex.ru/games/#app=597546');
  concurrent.requests[0].onload(ok);
  concurrent.move('https://yandex.ru/games/catalog');
  assert.equal(concurrent.requests.length, 1);
  assert.deepEqual(concurrent.redirects, []);
});
