(function () {
  var site = window.BALANCE_STAR || {};
  var contactUrl = site.contactUrl || "https://x.com/yi_pai2929";

  document.querySelectorAll("[data-contact]").forEach(function (el) {
    el.setAttribute("href", contactUrl);
  });
  document.querySelectorAll("[data-founder-x]").forEach(function (el) {
    el.setAttribute("href", site.founderX || contactUrl);
  });
  document.querySelectorAll("[data-founder-github]").forEach(function (el) {
    el.setAttribute("href", site.founderGithub || "https://github.com/yi-pai");
  });

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var header = document.querySelector(".site-header");
  if (header) {
    var syncHeader = function () {
      header.classList.toggle("is-solid", window.scrollY > 12);
    };
    syncHeader();
    window.addEventListener("scroll", syncHeader, { passive: true });
  }

  var heroMedia = document.querySelector(".hero-media");
  if (heroMedia && !reduce) {
    window.addEventListener("pointermove", function (event) {
      var x = Math.max(0, (event.clientX / window.innerWidth - 0.5) * 12);
      var y = (event.clientY / window.innerHeight - 0.5) * 8;
      heroMedia.style.setProperty("--px", x.toFixed(2) + "px");
      heroMedia.style.setProperty("--py", y.toFixed(2) + "px");
    }, { passive: true });
    window.addEventListener("scroll", function () {
      var shift = Math.min(window.scrollY * 0.08, 28);
      heroMedia.style.setProperty("--py", shift.toFixed(2) + "px");
    }, { passive: true });
  }
  if (heroMedia && document.querySelector(".hero-star")) {
    var loadHeroStar = function () {
      import("./hero-star.js").then(function (mod) {
        mod.mountHeroStar();
      }).catch(function () {});
    };
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(loadHeroStar, { timeout: 700 });
    } else {
      window.setTimeout(loadHeroStar, 120);
    }
  }

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector("#site-nav");
  if (toggle && nav) {
    function setMenu(open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      nav.classList.toggle("is-open", open);
    }
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setMenu(false);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setMenu(false);
        toggle.focus();
      }
    });
  }

  var navLinks = document.querySelectorAll('.nav a[href^="#"]');
  var sections = [];
  navLinks.forEach(function (link) {
    var section = document.getElementById(link.getAttribute("href").slice(1));
    if (section) sections.push({ link: link, section: section });
  });
  function updateActiveNav() {
    var y = window.scrollY + 120;
    var current = null;
    sections.forEach(function (item) {
      if (item.section.offsetTop <= y) current = item;
    });
    sections.forEach(function (item) {
      item.link.classList.toggle("is-active", item === current);
    });
  }
  if (sections.length) {
    updateActiveNav();
    window.addEventListener("scroll", updateActiveNav, { passive: true });
  }

  var reveals = document.querySelectorAll(".reveal");
  function showAll() {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }
  function revealVisible() {
    reveals.forEach(function (el) {
      if (el.classList.contains("is-in")) return;
      var rect = el.getBoundingClientRect();
      if (rect.bottom > 24 && rect.top < window.innerHeight - 24) el.classList.add("is-in");
    });
  }
  document.documentElement.setAttribute("data-reveals", "ready");
  if (reduce || !("IntersectionObserver" in window)) {
    showAll();
  } else {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach(function (el) { observer.observe(el); });
    revealVisible();
    window.addEventListener("scroll", revealVisible, { passive: true });
    window.addEventListener("resize", revealVisible);
    window.setTimeout(revealVisible, 700);
  }
})();
