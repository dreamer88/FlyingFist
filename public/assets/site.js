(function () {
  "use strict";

  // Mobile navigation toggle
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("primary-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      nav.classList.toggle("is-open", !expanded);
    });
  }

  // Highlight active navigation link (including /games/* -> Games)
  var path = window.location.pathname.replace(/\/+$/, "") || "/";
  document.querySelectorAll("#primary-nav a").forEach(function (link) {
    var rawHref = link.getAttribute("href") || "";
    var href = rawHref.replace(/\/+$/, "") || "/";
    var isGamesLink = rawHref === "/#games" || rawHref === "#games";
    if (isGamesLink && path.indexOf("/games/") === 0) {
      link.setAttribute("aria-current", "page");
    } else if (!rawHref.includes("#") && href === path) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  // Share / Copy-to-clipboard buttons
  function copyTextToClipboard(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          onDone(true);
        },
        function () {
          onDone(false);
        }
      );
      return;
    }
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      onDone(ok);
    } catch (_err) {
      onDone(false);
    }
  }

  document.querySelectorAll("[data-copy-text], [data-copy-target], [data-share-url]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var shareUrl = btn.getAttribute("data-share-url");
      var text = shareUrl || btn.getAttribute("data-copy-text");
      if (!text) {
        var targetId = btn.getAttribute("data-copy-target");
        var targetEl = targetId ? document.getElementById(targetId) : null;
        text = targetEl ? targetEl.textContent.trim() : "";
      }
      if (!text) return;

      var original = btn.textContent;
      var isShareButton = btn.hasAttribute("data-share-title") || btn.hasAttribute("data-share-url");
      var finish = function (ok) {
        btn.textContent = ok ? (isShareButton ? "Link Copied!" : "Copied!") : "Copy failed";
        window.setTimeout(function () {
          btn.textContent = original;
        }, 1600);
      };

      if (isShareButton && navigator.share) {
        var shareTitle = btn.getAttribute("data-share-title") || document.title;
        navigator.share({ title: shareTitle, url: text }).catch(function (err) {
          if (err && err.name === "AbortError") return;
          copyTextToClipboard(text, finish);
        });
        return;
      }

      copyTextToClipboard(text, finish);
    });
  });
})();
