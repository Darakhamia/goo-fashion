/*
 * GOO: holds back Clerk's core until someone needs it (G2-162,
 * docs/wiki/auth-users.md).
 *
 * ClerkProvider gets this file as its `clerkJSUrl` (src/app/layout.tsx), so
 * the script tag it prints in every page loads this instead of
 * clerk.browser.js (~90 KB gzip, ~330 KB to parse). The real address is in
 * `?src=`. Here `window.Clerk` becomes a stand-in whose `load()` — the one
 * call ClerkProvider makes — waits:
 *
 *  - a visitor with a Clerk session cookie (`__client_uat` above 0): no wait,
 *    the core starts loading as soon as this file runs, as before;
 *  - a guest: until the page asks for it — `window.__gooClerk.now()`, called
 *    by the first Clerk window or form, or once the page is done and the
 *    browser is idle (src/components/auth/clerk-ui-gate.ts).
 *
 * Then the stand-in steps aside: the real script runs, makes the real
 * `window.Clerk` (it only does when none is there), and the stand-in passes
 * `load()` on to it. ClerkProvider reads `window.Clerk` again after `load()`
 * and works with the real one from then on.
 *
 * Until then a guest is shown as signed out by our own hooks
 * (src/components/auth/clerk-client.ts), as Clerk would.
 */
(function () {
  "use strict";
  if (window.Clerk) return;

  var tag = document.currentScript || document.querySelector("script[data-clerk-js-script]");
  var src = null;
  try {
    src = new URL(tag.src, location.href).searchParams.get("src");
  } catch {
    // No address: leave Clerk to its own loader.
  }
  if (!src) return;

  // Same test as hasClerkSession() in src/components/auth/clerk-client.ts.
  var signedIn = /(?:^|;\s*)__client_uat(?:_[^=;]*)?=([1-9][0-9]*)/.test(document.cookie);

  var wantResolve;
  var wanted = new Promise(function (resolve) {
    wantResolve = resolve;
  });
  var fetching = null;
  var loading = null;

  // One try, then up to two more on a network error, like Clerk's own loader.
  function attempt(tries) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.crossOrigin = "anonymous";
      // The key, proxy and domain the core reads from its own tag.
      for (var i = 0; i < tag.attributes.length; i++) {
        var a = tag.attributes[i];
        if (/^data-clerk-(publishable-key|proxy-url|domain)$/.test(a.name)) s.setAttribute(a.name, a.value);
      }
      if (tag.nonce) s.nonce = tag.nonce;
      s.onload = function () {
        resolve();
      };
      s.onerror = function () {
        s.remove();
        if (tries > 1) {
          setTimeout(function () {
            attempt(tries - 1).then(resolve, reject);
          }, 1000);
        } else {
          reject(new Error("Failed to load Clerk"));
        }
      };
      document.head.appendChild(s);
    });
  }

  function fetchCore() {
    if (fetching) return fetching;
    // The core builds `window.Clerk` only when there is none.
    if (window.Clerk === stub) delete window.Clerk;
    fetching = attempt(3);
    return fetching;
  }

  var stub = {
    loaded: false,
    status: "loading",
    load: function (options) {
      if (loading) return loading;
      loading = wanted.then(fetchCore).then(function () {
        var real = window.Clerk;
        if (!real || real === stub || typeof real.load !== "function") throw new Error("Failed to load Clerk");
        return real.load(options);
      });
      return loading;
    },
  };

  function now() {
    wantResolve();
    fetchCore().catch(function () {});
  }

  window.Clerk = stub;
  window.__gooClerk = { now: now };
  if (signedIn || window.__gooClerkWanted) now();
})();
