// ==UserScript==
// @name         Yandex Games Redirect
// @namespace    urn:volodykira:game-3
// @version      3.1.0
// @description  Open the local catalogue from supported gaming sites without interrupting game 597546 or ads.
// @match        https://yandex.ru/games*
// @match        https://www.yandex.ru/games*
// @match        https://yandex.com/games*
// @match        https://www.yandex.com/games*
// @match        https://yandex.by/games*
// @match        https://yandex.kz/games*
// @match        https://yandex.uz/games*
// @match        https://yandex.com.tr/games*
// @match        https://vk.com/games*
// @match        https://www.vk.com/games*
// @match        https://m.vk.com/games*
// @match        https://vk.ru/games*
// @match        https://www.vk.ru/games*
// @match        https://m.vk.ru/games*
// @match        https://ok.ru/games*
// @match        https://www.ok.ru/games*
// @match        https://m.ok.ru/games*
// @match        https://minigames.mail.ru/*
// @match        https://igroutka.ru/*
// @match        https://www.igroutka.ru/*
// @match        https://min2win.ru/*
// @match        https://www.min2win.ru/*
// @match        https://ru.sgames.org/*
// @match        https://razlozhi.ru/*
// @match        https://www.razlozhi.ru/*
// @match        https://poki.com/*
// @match        https://www.poki.com/*
// @match        https://crazygames.com/*
// @match        https://www.crazygames.com/*
// @match        https://ru.y8.com/*
// @match        https://y8.com/*
// @match        https://www.y8.com/*
// @match        https://roblox.com/*
// @match        https://www.roblox.com/*
// @match        https://eaglercraft.com/*
// @match        https://www.eaglercraft.com/*
// @match        https://classic.minecraft.net/*
// @match        https://bloxd.io/*
// @match        https://miniblox.io/*
// @updateURL    https://raw.githubusercontent.com/VolodyKira/game_3/refs/heads/main/games-redirect.user.js
// @downloadURL  https://raw.githubusercontent.com/VolodyKira/game_3/refs/heads/main/games-redirect.user.js
// @run-at       document-start
// @noframes
// @grant        GM_xmlhttpRequest
// @connect      127.0.0.1
// ==/UserScript==

(() => {
  'use strict';

  const gameId = '597546';
  const local = 'http://127.0.0.1:8765';
  const health = `${local}/game3-health`;
  if (window.top !== window) return;

  const yandexHosts = new Set(['yandex.ru', 'www.yandex.ru', 'yandex.com', 'www.yandex.com', 'yandex.by', 'yandex.kz', 'yandex.uz', 'yandex.com.tr']);
  const appPath = /^\/app\/(?:[^/]+-)?(\d+)$/i;
  const adMarker = /^(?:ad|ads|adv|adfox|advert|advertising|advertisement|adbreak|preroll|midroll|interstitial|rewarded)(?:$|[-_/=?&])/i;

  // Each external rule is limited to known public entry points. No subdomain
  // wildcards, player paths, account pages, native game links, or checkout.
  const catalogues = new Map([
    ['vk.com', /^\/games(?:\/(?:catalog|search))?$/i],
    ['m.vk.com', /^\/games(?:\/(?:catalog|search))?$/i],
    ['vk.ru', /^\/games(?:\/(?:catalog|search))?$/i],
    ['m.vk.ru', /^\/games(?:\/(?:catalog|search))?$/i],
    ['ok.ru', /^\/games$/i],
    ['m.ok.ru', /^\/games$/i],
    ['minigames.mail.ru', /^\/(?:games|catalog)?$/i],
    ['igroutka.ru', /^\/(?:games|categories)?$/i],
    ['min2win.ru', /^\/(?:games|catalog)?$/i],
    ['ru.sgames.org', /^\/(?:games|categories)?$/i],
    ['razlozhi.ru', /^\/(?:patience-[a-z0-9-]+)?$/i],
    ['poki.com', /^\/(?:ru(?:\/|$))?(?:(?:g|c)\/[a-z0-9_-]+)?$/i],
    ['crazygames.com', /^\/(?:ru(?:\/|$))?(?:(?:game|c|t)\/[a-z0-9_-]+)?$/i],
    ['ru.y8.com', /^\/(?:(?:games|categories)(?:\/[a-z0-9_-]+)?)?$/i],
    ['y8.com', /^\/(?:(?:games|categories)(?:\/[a-z0-9_-]+)?)?$/i],
    ['roblox.com', /^\/(?:ru(?:-ru)?(?:\/|$))?(?:home|charts|discover|games(?:\/\d+(?:\/[a-z0-9_-]+)?)?)?$/i],
    ['eaglercraft.com', /^\/(?:play)?$/i],
    ['classic.minecraft.net', /^\/$/],
    ['bloxd.io', /^\/$/],
    ['miniblox.io', /^\/$/],
  ]);
  const blankLauncherParams = new Set(['eaglercraft.com', 'classic.minecraft.net', 'bloxd.io', 'miniblox.io']);
  const publicParam = /^(?:q|query|search|page|sort|category|genre|lang|hl|locale|utm_[a-z]+)$/i;

  function externalRouteFor(url) {
    if (url.protocol !== 'https:' || url.port || url.hash) return null;
    const host = url.hostname.replace(/^www\./, '');
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (!catalogues.get(host)?.test(path) || (blankLauncherParams.has(host) && url.search)) return null;
    if ([...url.searchParams.keys()].some(key => !publicParam.test(key))) return null;
    return 'catalog';
  }

  function pathOf(url) {
    if (url.protocol !== 'https:' || !yandexHosts.has(url.hostname) || !/^\/games(?:\/|$)/.test(url.pathname)) return null;
    return url.pathname.slice(6)
      .replace(/^\/(?:ar|az|be|en|es|fa|he|hi|hy|id|ja|ka|kk|ky|ru|sr|tg|th|tk|tr|uk|uz|vi|zh)(?:-[a-z]{2})?(?=\/|$)/i, '')
      .replace(/\/+$/, '') || '/';
  }

  function isGame(url, path = pathOf(url)) {
    if (!path) return false;
    if (appPath.exec(path)?.[1] === gameId) return true;
    const hashParams = new URLSearchParams(url.hash.slice(1));
    return ['app', 'app-id'].some(key => url.searchParams.getAll(key).includes(gameId) || hashParams.getAll(key).includes(gameId));
  }

  function routeFor(url, path) {
    if (!path) return null;
    const hash = url.hash.slice(1).replace(/^\/+/, '');
    if (adMarker.test(hash) || [...url.searchParams.keys(), ...new URLSearchParams(hash).keys()].some(key => adMarker.test(key))) return null;
    if (appPath.test(path) || path === '/all-games') return 'catalog';
    if (path === '/') return 'home';
    if (path === '/search') {
      const term = ['text', 'q', 'query'].map(key => url.searchParams.get(key)).find(Boolean);
      return term ? `search/${encodeURIComponent(term)}` : 'search/';
    }
    if (/^\/(?:catalog|shop|promos|categories|tags)$/i.test(path)) return path.slice(1).toLowerCase();
    if (/^\/tag\/[^/]+$/i.test(path)) return 'tags';
    if (/^\/category\/[a-z0-9_-]+$/i.test(path)) return path.slice(1).toLowerCase();
    return null; // Not a known catalogue route: keep internal, player, and ad pages untouched.
  }

  // Never take over a document once it has opened the game, even if an ad
  // replaces its address via the History API. Also protect page loads from it.
  let inGame = false;
  try { inGame = isGame(new URL(document.referrer)); } catch { /* No usable referrer. */ }
  let lastHref = '';
  let revision = 0;
  function openLocalCatalogue() {
    const url = new URL(window.location.href);
    if (url.href === lastHref) return;
    lastHref = url.href;
    const check = ++revision;
    const path = pathOf(url);
    if (isGame(url, path)) inGame = true;
    if (inGame) return;
    const route = path ? routeFor(url, path) : externalRouteFor(url);
    if (!route || typeof GM_xmlhttpRequest !== 'function') return;

    // Leave the official page alone when the local server is stopped or when
    // the browser navigates before the health check completes.
    GM_xmlhttpRequest({
      method: 'GET', url: health, timeout: 1200, anonymous: true, nocache: true,
      onload(response) {
        if (inGame || revision !== check || window.location.href !== url.href) return;
        if (response.status === 200 && (!response.finalUrl || response.finalUrl === health) &&
            typeof response.responseText === 'string' && response.responseText.trim() === 'game3-local-catalogue-v1') {
          window.location.replace(`${local}/game3-catalogue.html#${route}`);
        }
      },
    });
  }

  openLocalCatalogue();
  // External sites are checked only on initial load, not during gameplay or SPA navigation.
  if (!yandexHosts.has(window.location.hostname)) return;
  if (typeof window.navigation?.addEventListener === 'function') {
    window.navigation.addEventListener('currententrychange', openLocalCatalogue);
  } else {
    window.addEventListener('popstate', openLocalCatalogue);
    window.addEventListener('hashchange', openLocalCatalogue);
  }
})();
