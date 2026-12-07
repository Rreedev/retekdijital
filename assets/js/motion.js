/* Retek — motion layer
   Lenis + GSAP ScrollTrigger. Progressive: without JS the page stays complete. */
(function () {
  "use strict";

  var d = document;
  var root = d.documentElement;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var viewportWidth = function () {
    var visual = window.visualViewport ? Math.round(window.visualViewport.width) : 0;
    return Math.max(window.innerWidth || 0, d.documentElement.clientWidth || 0, visual, 0);
  };

  function showAll() {
    $$("[data-split], [data-reveal]").forEach(function (el) { el.classList.add("is-in"); });
  }

  if (!window.gsap || !window.ScrollTrigger) {
    showAll();
    return;
  }

  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);
  gsap.config({ force3D: true });
  ST.config({ ignoreMobileResize: false });

  /* -------------------------------------------------------
     Smooth scroll
     ------------------------------------------------------- */
  var lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({
      lerp: 0.08,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.25
    });
    window.__lenis = lenis;
    lenis.on("scroll", ST.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);

    var syncLenis = function () {
      if (d.body.classList.contains("menu-open")) lenis.stop();
      else lenis.start();
    };
    new MutationObserver(syncLenis).observe(d.body, { attributes: true, attributeFilter: ["class"] });

    d.addEventListener("click", function (e) {
      var a = e.target.closest("a[href^='#']");
      if (!a) return;
      var href = a.getAttribute("href");
      if (!href || href === "#") return;
      var target = d.querySelector(href);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -84, duration: 1.3 });
    });
  }

  /* -------------------------------------------------------
     Header hide / reveal
     ------------------------------------------------------- */
  var header = $("#siteHeader");
  var lastY = window.scrollY;
  var headerTick = false;
  function headerGo() {
    var y = window.scrollY;
    if (!header) return;
    if (y > 420 && y > lastY + 4) header.classList.add("is-hidden");
    else if (y < lastY - 4 || y < 120) header.classList.remove("is-hidden");
    lastY = y;
    headerTick = false;
  }
  window.addEventListener("scroll", function () {
    if (headerTick) return;
    headerTick = true;
    requestAnimationFrame(headerGo);
  }, { passive: true });

  if (header) {
    var headerHero = $("[data-hero]");
    if (headerHero) {
      ST.create({
        trigger: headerHero,
        start: "bottom 90px",
        end: "max",
        onEnter: function () { header.classList.add("is-solid"); },
        onLeaveBack: function () { header.classList.remove("is-solid"); }
      });
    }
  }

  /* -------------------------------------------------------
     Split words
     ------------------------------------------------------- */
  function splitWords(el, cls) {
    var i = 0;
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var parts = child.textContent.split(/(\s+)/);
          var frag = d.createDocumentFragment();
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(d.createTextNode(" "));
              return;
            }
            if (cls === "w") {
              var outer = d.createElement("span");
              outer.className = "w";
              var inner = d.createElement("span");
              inner.textContent = part;
              inner.style.setProperty("--i", i++);
              outer.appendChild(inner);
              frag.appendChild(outer);
            } else {
              var span = d.createElement("span");
              span.className = cls;
              span.textContent = part;
              frag.appendChild(span);
            }
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && child.tagName !== "BR" && child.tagName !== "SVG") {
          walk(child);
        }
      });
    };
    walk(el);
    return el;
  }

  $$("[data-split]").forEach(function (el) {
    splitWords(el, "w");
    if (el.classList.contains("hero__title")) {
      window.setTimeout(function () { el.classList.add("is-in"); }, 220);
      return;
    }
    ST.create({
      trigger: el,
      start: "top 88%",
      once: true,
      onEnter: function () { el.classList.add("is-in"); }
    });
  });

  /* -------------------------------------------------------
     Hero entrance
     ------------------------------------------------------- */
  var hero = $("[data-hero]");
  var stage = $(".stage");
  var deck = $(".deck");
  if (hero && stage) {
    gsap.set(".hero__top", { autoAlpha: 0, y: 16 });
    gsap.set(".hero__lead", { autoAlpha: 0, y: 20 });
    gsap.set(".hero__actions", { autoAlpha: 0, y: 18 });
    gsap.set(".stage", { autoAlpha: 0, y: 56, scale: 0.97 });
    gsap.set(".stage-chip", { autoAlpha: 0, y: 12 });
    gsap.set(".ticker", { autoAlpha: 0 });
    gsap.set(".hero__scroll", { autoAlpha: 0 });

    var intro = gsap.timeline({ delay: 0.25, defaults: { ease: "expo.out" } });
    intro.to(".hero__top", { autoAlpha: 1, y: 0, duration: 0.9 })
      .to(".hero__lead", { autoAlpha: 1, y: 0, duration: 0.9 }, "-=0.55")
      .to(".hero__actions", { autoAlpha: 1, y: 0, duration: 0.9 }, "-=0.7")
      .to(".stage", { autoAlpha: 1, y: 0, scale: 1, duration: 1.35 }, "-=0.55")
      .to(".stage-chip", { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.09 }, "-=0.85")
      .to(".ticker", { autoAlpha: 1, duration: 0.7 }, "-=0.65")
      .to(".hero__scroll", { autoAlpha: 1, duration: 0.6 }, "-=0.5");

    // Mouse drift on the stage
    if (fine && deck && $(".stage__ghost")) {
      var deckX = gsap.quickTo(deck, "x", { duration: 1.1, ease: "power3" });
      var deckY = gsap.quickTo(deck, "y", { duration: 1.1, ease: "power3" });
      var deckR = gsap.quickTo(deck, "rotation", { duration: 1.4, ease: "power3" });
      var ghostX = gsap.quickTo(".stage__ghost", "xPercent", { duration: 1.6, ease: "power3" });
      var chipA = gsap.quickTo(".stage-chip--a", "x", { duration: 1.4, ease: "power3" });
      var chipB = gsap.quickTo(".stage-chip--b", "x", { duration: 1.4, ease: "power3" });
      var chipC = gsap.quickTo(".stage-chip--c", "x", { duration: 1.4, ease: "power3" });

      hero.addEventListener("pointermove", function (e) {
        var nx = (e.clientX / window.innerWidth - 0.5) * 2;
        var ny = (e.clientY / window.innerHeight - 0.5) * 2;
        deckX(nx * 10);
        deckY(ny * 7);
        deckR(nx * 0.7);
        ghostX(nx * -1.5);
        chipA(nx * 16);
        chipB(nx * -12);
        chipC(nx * 20);
      });
      hero.addEventListener("pointerleave", function () {
        deckX(0); deckY(0); deckR(0); ghostX(0); chipA(0); chipB(0); chipC(0);
      });
    }

    gsap.to(".hero__inner", {
      y: -80,
      opacity: 0.35,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true }
    });
    gsap.to(".stage", {
      y: -50,
      scale: 1.02,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true }
    });
    gsap.to(".stage__ghost", {
      yPercent: 10,
      ease: "none",
      scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true }
    });

    if (window.__retekDeck) {
      var deckScrollStep = -1;
      ST.create({
        trigger: hero,
        start: "top top",
        end: "bottom top",
        onUpdate: function (self) {
          var step = Math.min(3, Math.floor(self.progress * 4));
          if (step !== deckScrollStep) {
            deckScrollStep = step;
            window.__retekDeck.go(step);
          }
        }
      });
    }
  }

  /* -------------------------------------------------------
     Ticker
     ------------------------------------------------------- */
  var tickerTrack = $("#tickerTrack");
  var tickerGroup = $("#tickerGroup");
  if (tickerTrack && tickerGroup) {
    var tickerTween = null;
    var tickerGroupW = 0;
    var tickerVisible = true;
    var tickerResizeTimer = null;
    var tickerWrap = tickerTrack.closest(".ticker");

    var buildTicker = function () {
      if (tickerTween) {
        tickerTween.kill();
        tickerTween = null;
      }
      $$(".ticker__group", tickerTrack).forEach(function (group, index) {
        if (index > 0) group.remove();
      });
      tickerGroupW = tickerGroup.getBoundingClientRect().width;
      if (!tickerGroupW) return;

      var copies = Math.ceil((viewportWidth() + tickerGroupW) / tickerGroupW) + 1;
      for (var i = 1; i < copies; i += 1) {
        var clone = tickerGroup.cloneNode(true);
        clone.removeAttribute("id");
        clone.setAttribute("aria-hidden", "true");
        tickerTrack.appendChild(clone);
      }

      gsap.set(tickerTrack, { x: 0 });
      tickerTween = gsap.to(tickerTrack, {
        x: -tickerGroupW,
        duration: Math.max(16, tickerGroupW / 50),
        repeat: -1,
        ease: "none"
      });
      if (!tickerVisible) tickerTween.pause();
    };

    if (tickerWrap && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        tickerVisible = entries[0].isIntersecting;
        if (tickerTween) {
          if (tickerVisible) tickerTween.play();
          else tickerTween.pause();
        }
      }, { threshold: 0 }).observe(tickerWrap);
    }

    buildTicker();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(buildTicker);
    var scheduleTicker = function () {
      window.clearTimeout(tickerResizeTimer);
      tickerResizeTimer = window.setTimeout(buildTicker, 180);
    };
    window.addEventListener("resize", scheduleTicker);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleTicker);
  }

  /* -------------------------------------------------------
     Manifesto word highlight
     ------------------------------------------------------- */
  var manifesto = $(".manifesto__text");
  if (manifesto) {
    splitWords(manifesto, "mw");
    gsap.to($$(".mw", manifesto), {
      opacity: 1,
      stagger: 0.12,
      ease: "none",
      scrollTrigger: {
        trigger: manifesto,
        start: "top 78%",
        end: "bottom 52%",
        scrub: true
      }
    });
  }

  /* -------------------------------------------------------
     Benefits rail — continuous, scroll-reactive marquee
     ------------------------------------------------------- */
  var rail = $("#benefitRail");
  var railTrack = $("#benefitTrack");
  var railGroup = $("#railGroup");
  if (rail && railTrack && railGroup) {
    rail.classList.add("is-marquee");

    var railPause = $("#railPause");
    var railX = 0;
    var railSkew = 0;
    var railGroupW = 0;
    var railHover = false;
    var railUserPaused = false;
    var railVisible = true;
    var railResizeTimer = null;

    var buildRail = function () {
      $$(".rail__group", railTrack).forEach(function (group, index) {
        if (index > 0) group.remove();
      });
      railGroupW = railGroup.getBoundingClientRect().width;
      if (!railGroupW) return;

      var copies = Math.ceil((viewportWidth() + railGroupW) / railGroupW) + 1;
      for (var i = 1; i < copies; i += 1) {
        var clone = railGroup.cloneNode(true);
        clone.removeAttribute("id");
        clone.setAttribute("aria-hidden", "true");
        Array.prototype.forEach.call(clone.querySelectorAll("a, button"), function (el) {
          el.setAttribute("tabindex", "-1");
        });
        railTrack.appendChild(clone);
      }
      railX = 0;
    };

    buildRail();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(buildRail);
    var scheduleRail = function () {
      window.clearTimeout(railResizeTimer);
      railResizeTimer = window.setTimeout(buildRail, 180);
    };
    window.addEventListener("resize", scheduleRail);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleRail);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        railVisible = entries[0].isIntersecting;
      }, { threshold: 0 }).observe(rail);
    }

    var railTick = function () {
      if (!railVisible) return;
      var velocity = lenis ? (lenis.velocity || 0) : 0;
      var speed = 0.9;
      if (railUserPaused) speed = 0;
      else if (railHover) speed = 0.12;
      else speed = 0.9 + Math.max(-2.4, Math.min(2.4, velocity * 0.05));

      railX -= speed;
      if (railGroupW > 0) {
        if (-railX >= railGroupW) railX += railGroupW;
        if (railX > 0) railX -= railGroupW;
      }

      var targetSkew = Math.max(-3, Math.min(3, -velocity * 0.08));
      railSkew += (targetSkew - railSkew) * 0.08;
      railTrack.style.transform = "translate3d(" + railX + "px,0,0) skewX(" + railSkew + "deg)";
    };
    gsap.ticker.add(railTick);

    rail.addEventListener("mouseenter", function () { railHover = true; });
    rail.addEventListener("mouseleave", function () { railHover = false; });
    rail.addEventListener("focusin", function () { railHover = true; });
    rail.addEventListener("focusout", function (e) {
      if (!rail.contains(e.relatedTarget)) railHover = false;
    });

    if (railPause) {
      railPause.addEventListener("click", function () {
        railUserPaused = !railUserPaused;
        railPause.setAttribute("aria-pressed", railUserPaused ? "true" : "false");
        railPause.textContent = railUserPaused ? "Oynat" : "Duraklat";
      });
    }
  }

  /* -------------------------------------------------------
     Feature reel
     ------------------------------------------------------- */
  var reelPin = $("#featurePin");
  var reelPanels = $$(".reel-panel");
  var reelNav = $$("#reelNav button");
  var reelIndex = $("#reelIndex");
  var reelWord = $("#reelWord");
  var reelProgress = $("#reelProgress");
  var reelCurrent = 0;

  function setReel(index, progress) {
    index = Math.max(0, Math.min(reelPanels.length - 1, index));
    var changed = index !== reelCurrent;
    reelCurrent = index;
    reelPanels.forEach(function (panel, i) { panel.classList.toggle("is-active", i === index); });
    reelNav.forEach(function (button, i) { button.classList.toggle("is-active", i === index); });
    if (reelIndex) reelIndex.textContent = pad(index + 1);
    if (reelWord) {
      reelWord.textContent = reelPanels[index].getAttribute("data-word");
      if (changed) {
        gsap.fromTo(reelWord, { opacity: 0.25, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.6, ease: "power3.out" });
      }
    }
    if (reelProgress) reelProgress.style.transform = "scaleX(" + (progress || 0) + ")";
  }

  if (reelPin && reelPanels.length) {
    var reelMM = gsap.matchMedia();
    reelMM.add("(min-width: 901px)", function () {
      var st = ST.create({
        trigger: reelPin,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        onUpdate: function (self) {
          var p = self.progress;
          var index = Math.min(reelPanels.length - 1, Math.floor(p * reelPanels.length));
          setReel(index, p);
        }
      });
      return function () { st.kill(); };
    });

    reelNav.forEach(function (button, i) {
      button.addEventListener("click", function () {
        var top = reelPin.getBoundingClientRect().top + window.scrollY;
        var travel = reelPin.offsetHeight - window.innerHeight;
        var y = top + travel * ((i + 0.5) / reelPanels.length);
        if (lenis) lenis.scrollTo(y, { duration: 1.2 });
        else window.scrollTo({ top: y, behavior: "smooth" });
      });
    });
    setReel(0, 0);
  }

  /* -------------------------------------------------------
     Magnetic buttons
     ------------------------------------------------------- */
  if (fine) {
    $$("[data-magnetic]").forEach(function (el) {
      var xTo = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3" });
      var yTo = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3" });
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.16);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.22);
      });
      el.addEventListener("pointerleave", function () { xTo(0); yTo(0); });
    });
  }

  /* -------------------------------------------------------
     Footer word + scroll meter
     ------------------------------------------------------- */
  var footerWord = $(".footer__word span");
  if (footerWord) {
    gsap.fromTo(footerWord, { yPercent: 65 }, {
      yPercent: 0,
      ease: "none",
      scrollTrigger: { trigger: ".footer__word", start: "top bottom", end: "bottom bottom", scrub: true }
    });
  }
  var meter = $("#scrollMeter");
  if (meter) {
    gsap.to(meter, {
      scaleY: 1,
      ease: "none",
      scrollTrigger: { trigger: d.body, start: "top top", end: "bottom bottom", scrub: true }
    });
  }

  /* -------------------------------------------------------
     Recalculate after fonts
     ------------------------------------------------------- */
  if (d.fonts && d.fonts.ready) {
    d.fonts.ready.then(function () {
      window.dispatchEvent(new Event("resize"));
      ST.refresh();
    });
  }

  var stResizeTimer = null;
  var refreshST = function () {
    window.clearTimeout(stResizeTimer);
    stResizeTimer = window.setTimeout(function () { ST.refresh(); }, 180);
  };
  window.addEventListener("resize", refreshST);
  window.addEventListener("orientationchange", refreshST);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", refreshST);
  window.addEventListener("load", function () { ST.refresh(); });
})();
