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
  document.querySelectorAll("[data-research]").forEach(function (el) {
    el.setAttribute("href", site.researchUrl || "https://github.com/yi-pai/dynamic-lvr-fee-hook");
  });

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector("#site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("is-open", !open);
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
      });
    });
  }

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealed = document.querySelectorAll(".reveal");
  function showAll() {
    revealed.forEach(function (el) {
      el.classList.add("is-visible");
    });
  }
  if (!reduce && "IntersectionObserver" in window) {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -4% 0px" }
    );
    revealed.forEach(function (el) {
      observer.observe(el);
    });
    window.setTimeout(showAll, 1600);
  } else {
    showAll();
  }
})();
