/* Retek — interactions */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };
  var pad = function (n) { return String(n).padStart(2, "0"); };

  /* -------------------------------------------------------
     Header & mobile menu
     ------------------------------------------------------- */
  var header = $("#siteHeader");
  var heroSection = document.querySelector("[data-hero]");
  var menuToggle = $("#menuToggle");
  var mobileMenu = $("#mobileMenu");
  var mainEl = $("main");
  var footerEl = $(".site-footer");

  var onScrollHeader = function () {
    if (!header) return;
    var solid = !heroSection || heroSection.getBoundingClientRect().bottom < 90;
    header.classList.toggle("is-solid", solid);
    header.classList.toggle("is-pinned", window.scrollY > 8);
  };
  onScrollHeader();
  window.addEventListener("scroll", onScrollHeader, { passive: true });
  window.addEventListener("resize", onScrollHeader);

  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    if (menuToggle) {
      menuToggle.setAttribute("aria-expanded", open ? "true" : "false");
      menuToggle.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
    }
    if (mobileMenu) mobileMenu.setAttribute("aria-hidden", open ? "false" : "true");
    [mainEl, footerEl].forEach(function (el) {
      if (!el) return;
      if (open) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
    if (open) {
      var firstLink = mobileMenu && $("a", mobileMenu);
      if (firstLink) window.setTimeout(function () { firstLink.focus(); }, 80);
    }
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener("click", function () {
      setMenu(!document.body.classList.contains("menu-open"));
    });
    $$("a", mobileMenu).forEach(function (link) {
      link.addEventListener("click", function () {
        setMenu(false);
        menuToggle.focus();
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("menu-open")) {
        setMenu(false);
        menuToggle.focus();
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 900 && document.body.classList.contains("menu-open")) setMenu(false);
    });
  }

  /* -------------------------------------------------------
     Scroll reveal
     ------------------------------------------------------- */
  var revealEls = $$("[data-reveal]");
  if ("IntersectionObserver" in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    revealEls.forEach(function (el) { revealObserver.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* -------------------------------------------------------
     Hero deck
     ------------------------------------------------------- */
  var deck = $("#deck");
  if (deck) {
    var cards = $$(".deck-card", deck);
    var dots = $$(".deck__dot", deck);
    var count = $("#deckCount");
    var pauseButton = $("#deckPause");
    var active = 0;
    var timer = null;
    var paused = false;
    var userPaused = false;

    function updateDeck(next, fromUser) {
      active = (next + cards.length) % cards.length;
      cards.forEach(function (card, i) {
        var diff = (i - active + cards.length) % cards.length;
        card.classList.toggle("is-active", diff === 0);
        card.classList.toggle("is-next", diff === 1);
        card.classList.toggle("is-prev", diff === 3);
        card.classList.toggle("is-hidden", diff === 2);
        card.setAttribute("aria-hidden", diff === 0 ? "false" : "true");
      });
      dots.forEach(function (dot, i) {
        var isActive = i === active;
        dot.classList.toggle("is-active", isActive);
        dot.setAttribute("aria-selected", isActive ? "true" : "false");
        dot.tabIndex = isActive ? 0 : -1;
      });
      if (count) count.textContent = pad(active + 1) + " / " + pad(cards.length);
      if (fromUser) restartDeck();
    }

    function restartDeck() {
      window.clearInterval(timer);
      if (paused || userPaused) return;
      timer = window.setInterval(function () { updateDeck(active + 1); }, 5200);
    }

    dots.forEach(function (dot, i) {
      dot.addEventListener("click", function () { updateDeck(i, true); });
      dot.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = i + 1;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = i - 1;
        if (e.key === "Home") next = 0;
        if (e.key === "End") next = cards.length - 1;
        if (next !== null) {
          e.preventDefault();
          updateDeck(next, true);
          dots[active].focus();
        }
      });
    });

    deck.addEventListener("focusin", function () { paused = true; window.clearInterval(timer); });
    deck.addEventListener("focusout", function (e) {
      if (!deck.contains(e.relatedTarget)) { paused = false; restartDeck(); }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) window.clearInterval(timer);
      else restartDeck();
    });

    if (pauseButton) {
      pauseButton.addEventListener("click", function () {
        userPaused = !userPaused;
        pauseButton.setAttribute("aria-pressed", userPaused ? "true" : "false");
        pauseButton.textContent = userPaused ? "Oynat" : "Duraklat";
        if (!userPaused) paused = false;
        restartDeck();
      });
    }

    // Pointer drag / swipe
    var cardsWrap = $("#deckCards");
    if (cardsWrap) {
      var startX = 0;
      var startY = 0;
      var dragging = false;
      cardsWrap.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        startX = e.clientX;
        startY = e.clientY;
        dragging = true;
      });
      cardsWrap.addEventListener("pointerup", function (e) {
        if (!dragging) return;
        dragging = false;
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
          updateDeck(active + (dx < 0 ? 1 : -1), true);
        }
      });
      cardsWrap.addEventListener("pointercancel", function () { dragging = false; });
    }

    updateDeck(0);
    restartDeck();
    window.__retekDeck = { go: updateDeck };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            if (!paused && !userPaused) restartDeck();
          } else {
            window.clearInterval(timer);
          }
        });
      }, { threshold: 0.05 }).observe(deck);
    }
    reduceMotion.addEventListener && reduceMotion.addEventListener("change", restartDeck);
  }

  /* -------------------------------------------------------
     Why Retek — scroll synced
     ------------------------------------------------------- */
  var whyItems = $$(".why-item");
  var whyBig = $("#whyBig");
  var whyLabel = $("#whyLabel");
  var whyRail = $("#whyRail");
  var whyDots = $$("#whyDots span");

  function setWhy(index) {
    whyItems.forEach(function (item, i) { item.classList.toggle("is-active", i === index); });
    whyDots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === index);
      dot.classList.toggle("is-done", i < index);
    });
    if (whyBig) whyBig.textContent = pad(index + 1);
    if (whyLabel && whyItems[index]) whyLabel.textContent = whyItems[index].getAttribute("data-label");
    if (whyRail) whyRail.style.width = (((index + 1) / whyItems.length) * 100) + "%";
  }

  if (whyItems.length) {
    if ("IntersectionObserver" in window) {
      var whyObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            setWhy(whyItems.indexOf(entry.target));
          }
        });
      }, { rootMargin: "-38% 0px -45% 0px", threshold: 0 });
      whyItems.forEach(function (item) { whyObserver.observe(item); });
    }
    setWhy(0);
  }

  /* -------------------------------------------------------
     Plans
     ------------------------------------------------------- */
  var PLANS = {
    standart: {
      tag: "Başlangıç",
      index: "01 / 03",
      name: "Standart",
      price: "8.750 ₺",
      desc: "Hızlıca yayına çıkmak isteyen küçük işletmeler için.",
      features: [
        "İşletmeye özel site tasarımı",
        "Hazır kurumsal site yapısı",
        "Ultra hızlı hosting",
        "256 bit SSL sertifikası",
        "Mobil uyumlu tasarım",
        "SEO uyumlu altyapı",
        "Gelişmiş yönetim paneli",
        "Online randevu / rezervasyon",
        "1 kurumsal e-posta",
        "Firmaya özel logo",
        "10 sayfaya kadar",
        "WhatsApp butonu"
      ]
    },
    gelismis: {
      tag: "En çok tercih edilen",
      index: "02 / 03",
      name: "Gelişmiş",
      price: "22.000 ₺",
      desc: "Büyüyen markalar ve kurumsal firmalar için tam donanım.",
      features: [
        "Standart paketteki her şey",
        "20 sayfaya kadar",
        "5 kurumsal e-posta",
        "Açılış hızı optimizasyonu",
        "Google Haritalar işletme kaydı",
        "Google Analytics kurulumu",
        "Google Search Console kaydı",
        "2 dil seçeneği",
        "Blog / haber sistemi",
        "Gelişmiş form ve entegrasyon",
        "Teknik destek"
      ]
    },
    eticaret: {
      tag: "Online satış",
      index: "03 / 03",
      name: "E-ticaret",
      price: "49.990 ₺",
      desc: "Ürünlerini internetten satmaya başlamak isteyenler için.",
      features: [
        "Standart paketteki her şey",
        "30 sayfaya kadar",
        "10 kurumsal e-posta",
        "Ürün ve kategori modülü",
        "Ürün seçenek / varyant sistemi",
        "Sepet ve ödeme modülü",
        "Kredi kartı, havale, kapıda ödeme",
        "İndirim kuponu modülü",
        "Üyelik sistemi",
        "Canlı destek entegrasyonu",
        "Teknik destek"
      ]
    }
  };

  var planRows = $$(".plan-row");
  var planDetail = $("#planDetail");
  var planInner = $("#planDetailInner");
  var planSwapTimer = null;

  function setPlan(key) {
    var plan = PLANS[key];
    if (!plan || !planRows.length) return;
    planRows.forEach(function (row) {
      var on = row.getAttribute("data-plan") === key;
      row.classList.toggle("is-active", on);
      row.setAttribute("aria-selected", on ? "true" : "false");
    });

    var render = function () {
      $("#planTag").textContent = plan.tag;
      $("#planIndex").textContent = plan.index;
      $("#planName").textContent = plan.name;
      $("#planDesc").textContent = plan.desc;
      $("#planPrice").textContent = plan.price;
      var list = $("#planFeatures");
      list.innerHTML = plan.features.map(function (feature) {
        return '<li><svg class="icon" aria-hidden="true"><use href="#i-check"/></svg><span>' + feature + "</span></li>";
      }).join("");
      var cta = $("[data-select-plan]", planDetail);
      if (cta) {
        cta.setAttribute("data-select-plan", plan.name);
        cta.innerHTML = plan.name + " paketi seç <svg class=\"icon\"><use href=\"#i-arrow\"/></svg>";
      }
      planInner.classList.remove("is-swapping");
    };

    window.clearTimeout(planSwapTimer);
    planInner.classList.add("is-swapping");
    planSwapTimer = window.setTimeout(render, 160);
  }

  if (planRows.length) {
    planRows.forEach(function (row) {
      var activate = function () { setPlan(row.getAttribute("data-plan")); };
      row.addEventListener("mouseenter", activate);
      row.addEventListener("focus", activate);
      row.addEventListener("click", function () {
        activate();
        if (window.innerWidth <= 1000 && planDetail) {
          var top = planDetail.getBoundingClientRect().top + window.scrollY - 84;
          if (window.__lenis) window.__lenis.scrollTo(top, { duration: 1.1 });
          else window.scrollTo({ top: top, behavior: "smooth" });
        }
      });
      row.addEventListener("keydown", function (e) {
        var i = planRows.indexOf(row);
        var next = null;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (i + 1) % planRows.length;
        if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (i - 1 + planRows.length) % planRows.length;
        if (e.key === "Home") next = 0;
        if (e.key === "End") next = planRows.length - 1;
        if (next !== null) {
          e.preventDefault();
          planRows[next].focus();
          setPlan(planRows[next].getAttribute("data-plan"));
        }
      });
    });
    setPlan("standart");
  }

  /* -------------------------------------------------------
     Configurator
     ------------------------------------------------------- */
  var configForm = $("#configForm");
  if (configForm) {
    var types = {
      kurumsal: { name: "Kurumsal", base: 8750, included: 10 },
      eticaret: { name: "E-ticaret", base: 49990, included: 12 },
      portfolyo: { name: "Portfolyo", base: 7000, included: 5 },
      teksayfa: { name: "Tek sayfa", base: 4500, included: 1 },
      blog: { name: "Blog", base: 8000, included: 6 }
    };
    var pageRange = $("#pageRange");
    var quoteTotal = $("#quoteTotal");
    var quoteMarker = $("#quoteMarker");
    var quoteLevel = $("#quoteLevel");
    var quoteCta = $("#quoteCta");
    var numberFrame = null;

    var domainCheck = $("#domainCheck");
    var domainNameInput = $("#domainName");
    var domainCheckBtn = $("#domainCheckBtn");
    var domainStatusText = $("#domainStatusText");
    var domainMeta = $("#domainMeta");
    var domainBadge = $("#domainBadge");
    var domainNatro = $("#domainNatro");
    var domainSuggestions = $("#domainSuggestions");
    var domainSkip = $("#domainSkip");
    var domainRequest = null;
    var domainState = {
      name: "",
      price: 860,
      display: "860 ₺",
      label: ".com (varsayılan)",
      status: "default",
      classic: true,
      natro: null
    };

    var fmt = function (n) { return new Intl.NumberFormat("tr-TR").format(n) + " ₺"; };
    var escapeHtml = function (value) {
      return String(value).replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
      });
    };

    function currentConfig() {
      var typeInput = $('input[name="siteType"]:checked', configForm);
      var typeKey = typeInput ? typeInput.value : "kurumsal";
      var type = types[typeKey];
      var pages = parseInt(pageRange.value, 10);
      var extras = $$('input[name="extra"]:checked', configForm).map(function (input) {
        return { value: input.value, label: input.getAttribute("data-label"), price: Number(input.getAttribute("data-price")) };
      });
      var skipDomain = Boolean(domainSkip && domainSkip.checked);
      var taken = domainState.status === "taken";
      var domainPrice = skipDomain || taken ? 0 : domainState.price;
      var extraPagePrice = Math.max(0, pages - type.included) * 450;
      var extrasPrice = extras.reduce(function (sum, item) { return sum + item.price; }, 0);
      var total = type.base + extraPagePrice + extrasPrice + domainPrice;
      return {
        typeKey: typeKey,
        type: type,
        pages: pages,
        extras: extras,
        skipDomain: skipDomain,
        domainName: skipDomain ? "Mevcut alan adım var" : (domainState.label || "Alan adı seçilmedi"),
        domainPrice: domainPrice,
        domainDisplay: skipDomain ? "Mevcut" : (taken ? "—" : domainState.display),
        extraPagePrice: extraPagePrice,
        extrasPrice: extrasPrice,
        total: total
      };
    }

    function setDomainStatus(state, html) {
      if (!domainCheck) return;
      domainCheck.setAttribute("data-state", state);
      if (domainStatusText) domainStatusText.innerHTML = html;
    }

    function setDomainLoading(loading) {
      if (!domainCheck) return;
      domainCheck.classList.toggle("is-loading", loading);
      if (domainCheckBtn) domainCheckBtn.disabled = loading || Boolean(domainSkip && domainSkip.checked);
    }

    function cleanDomainInput(value) {
      return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .split(/[/?#]/)[0]
        .replace(/\.+$/, "");
    }

    function normalizeDomain(value) {
      var clean = cleanDomainInput(value);
      if (clean && clean.indexOf(".") === -1) clean += ".com";
      return clean;
    }

    function baseDomainName(value) {
      return cleanDomainInput(value)
        .split(".")[0]
        .replace(/[^a-z0-9-]/g, "");
    }

    function hasDomainTld(value) {
      var clean = cleanDomainInput(value);
      return clean.indexOf(".") > 0 && clean.split(".").pop().length >= 2;
    }

    function clearDomainSuggestions() {
      if (!domainSuggestions) return;
      domainSuggestions.hidden = true;
      domainSuggestions.innerHTML = "";
    }

    function resetDomainToDefault() {
      domainState.name = "";
      domainState.price = 860;
      domainState.display = "860 ₺";
      domainState.label = ".com (varsayılan)";
      domainState.status = "default";
      domainState.classic = true;
      domainState.natro = null;
      if (domainMeta) domainMeta.hidden = true;
      clearDomainSuggestions();
    }

    function applyDomainResult(data) {
      clearDomainSuggestions();
      domainState.name = data.domain;
      domainState.classic = Boolean(data.classic);
      domainState.natro = data.natro;
      domainState.status = data.available === false ? "taken" : "ok";

      if (domainMeta) domainMeta.hidden = false;
      if (domainBadge) {
        domainBadge.textContent = data.available === false
          ? "Alınmış"
          : data.available === true
            ? "Müsait"
            : "Kontrol edildi";
      }
      if (domainNatro) {
        domainNatro.textContent = data.tld
          ? "." + data.tld + (data.available === false ? " · başka bir uzantı deneyin" : " · yıllık " + fmt(data.sellPrice))
          : "";
      }

      if (data.available === false) {
        domainState.price = 0;
        domainState.display = "—";
        domainState.label = data.domain;
        setDomainStatus("taken", "<strong>" + escapeHtml(data.domain) + "</strong> şu an alınmış görünüyor. Farklı bir isim veya uzantı deneyin.");
        return;
      }

      if (!Number.isFinite(data.sellPrice)) {
        domainState.price = 0;
        domainState.display = "—";
        domainState.label = data.domain;
        setDomainStatus("error", "<strong>" + escapeHtml(data.domain) + "</strong> için özel teklif gerekiyor. Bize yazın.");
        return;
      }

      domainState.price = data.sellPrice;
      domainState.display = fmt(data.sellPrice);
      domainState.label = data.domain;
      var availableNote = data.available === true ? "müsait" : "müsaitlik doğrulanamadı";
      setDomainStatus("ok",
        "<strong>" + escapeHtml(data.domain) + "</strong> " + availableNote + " · yıllık <em>" + fmt(data.sellPrice) + "</em>"
      );
    }

    function suggestDomainOptions() {
      var base = baseDomainName(domainNameInput.value);
      if (!base || base.length < 2) {
        setDomainStatus("error", "Önce bir isim yazın. Örnek: <strong>leosandjital</strong>");
        domainNameInput.focus();
        return;
      }
      if (domainRequest && domainRequest.abort) domainRequest.abort();
      domainRequest = typeof AbortController !== "undefined" ? new AbortController() : null;
      setDomainLoading(true);
      clearDomainSuggestions();
      setDomainStatus("loading", "<strong>" + escapeHtml(base) + "</strong> için uzantılar kontrol ediliyor…");
      fetch("/api/domain-suggest?name=" + encodeURIComponent(base), domainRequest ? { signal: domainRequest.signal } : undefined)
        .then(function (response) {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.json();
        })
        .then(function (data) {
          if (!data || !data.ok) {
            setDomainStatus("error", escapeHtml(data && data.error ? data.error : "Öneriler alınamadı."));
            return;
          }
          var availableCount = 0;
          var html = data.suggestions.map(function (item) {
            var taken = item.available === false;
            if (!taken) availableCount += 1;
            var price = Number.isFinite(item.sellPrice) ? fmt(item.sellPrice) : "Özel teklif";
            var state = taken ? "Alınmış" : item.available === true ? "Müsait" : "Kontrol et";
            return '<button type="button" class="domain-chip' + (taken ? " is-taken" : "") + '" data-domain="' + escapeHtml(item.domain) + '"' + (taken ? " disabled" : "") + '>' +
              '<span>.' + escapeHtml(item.tld) + '</span><strong>' + price + '</strong><small>' + state + '</small></button>';
          }).join("");
          if (domainSuggestions) {
            domainSuggestions.innerHTML = html;
            domainSuggestions.hidden = false;
          }
          setDomainStatus(
            availableCount ? "ok" : "taken",
            availableCount
              ? "<strong>" + escapeHtml(base) + "</strong> için bir uzantı seçin. Fiyatlar yıllıktır."
              : "<strong>" + escapeHtml(base) + "</strong> için önerilen uzantılar alınmış. Farklı bir isim deneyin."
          );
        })
        .catch(function (error) {
          if (error && error.name === "AbortError") return;
          setDomainStatus("error", "Alan adı önerileri şu an alınamadı. Bağlantınızı kontrol edip tekrar deneyin.");
        })
        .then(function () {
          setDomainLoading(false);
          domainRequest = null;
        });
    }

    function checkDomain() {
      if (!domainNameInput || !domainCheckBtn) return;
      if (domainSkip && domainSkip.checked) return;
      if (!hasDomainTld(domainNameInput.value)) {
        suggestDomainOptions();
        return;
      }
      var domain = normalizeDomain(domainNameInput.value);
      if (!domain) {
        setDomainStatus("error", "Önce bir alan adı yazın. Örnek: <strong>firmaadi.com</strong>");
        domainNameInput.focus();
        return;
      }
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
        setDomainStatus("error", "Geçerli bir alan adı yazın. Örnek: <strong>firmaadi.com</strong>");
        domainNameInput.focus();
        return;
      }
      if (domainNameInput.value.trim().toLowerCase() !== domain) domainNameInput.value = domain;
      if (domainRequest && domainRequest.abort) domainRequest.abort();
      domainRequest = typeof AbortController !== "undefined" ? new AbortController() : null;
      setDomainLoading(true);
      clearDomainSuggestions();
      setDomainStatus("loading", "<strong>" + escapeHtml(domain) + "</strong> kontrol ediliyor…");
      fetch("/api/domain-check?domain=" + encodeURIComponent(domain), domainRequest ? { signal: domainRequest.signal } : undefined)
        .then(function (response) {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.json();
        })
        .then(function (data) {
          if (!data || !data.ok) {
            setDomainStatus("error", escapeHtml(data && data.error ? data.error : "Kontrol yapılamadı. Lütfen tekrar deneyin."));
            return;
          }
          applyDomainResult(data);
          updateConfig();
        })
        .catch(function (error) {
          if (error && error.name === "AbortError") return;
          setDomainStatus("error", "Alan adı kontrolü şu an yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.");
        })
        .then(function () {
          setDomainLoading(false);
          domainRequest = null;
        });
    }

    function setDomainSkip(enabled) {
      if (!domainCheck) return;
      domainCheck.classList.toggle("is-disabled", enabled);
      if (domainNameInput) domainNameInput.disabled = enabled;
      if (domainCheckBtn) domainCheckBtn.disabled = enabled;
      if (enabled) {
        if (domainRequest && domainRequest.abort) domainRequest.abort();
        clearDomainSuggestions();
        if (domainMeta) domainMeta.hidden = true;
        setDomainStatus("idle", "Mevcut alan adınızı kullanıyorsunuz; alan adı bedeli toplama eklenmedi.");
      } else if (domainState.name) {
        if (domainMeta) domainMeta.hidden = false;
        setDomainStatus(domainState.status === "taken" ? "taken" : "ok",
          "<strong>" + escapeHtml(domainState.name) + "</strong> için <em>" + domainState.display + "</em> yıllık fiyat geçerli.");
      } else {
        resetDomainToDefault();
        setDomainStatus("idle", "Alan adını yazın; müsaitliği ve yıllık fiyatı hemen gösterelim.");
      }
    }

    if (domainNameInput) {
      domainNameInput.addEventListener("input", function () {
        if (domainSkip && domainSkip.checked) return;
        if (domainState.name && normalizeDomain(domainNameInput.value) !== domainState.name) {
          resetDomainToDefault();
          setDomainStatus("idle", "Yeni alan adı için <strong>Fiyatı kontrol et</strong>’e basın.");
          updateConfig();
        } else if (!domainState.name && domainNameInput.value.trim()) {
          clearDomainSuggestions();
        }
      });
      domainNameInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          checkDomain();
        }
      });
    }
    if (domainCheckBtn) domainCheckBtn.addEventListener("click", checkDomain);
    if (domainSuggestions) {
      domainSuggestions.addEventListener("click", function (event) {
        var chip = event.target.closest ? event.target.closest(".domain-chip") : null;
        if (!chip || chip.disabled) return;
        var domain = chip.getAttribute("data-domain");
        if (!domain) return;
        domainNameInput.value = domain;
        checkDomain();
      });
    }
    if (domainSkip) {
      domainSkip.addEventListener("change", function () {
        setDomainSkip(domainSkip.checked);
        updateConfig();
      });
    }

    function animateTotal(to) {
      var from = Number(quoteTotal.getAttribute("data-value") || to);
      quoteTotal.setAttribute("data-value", String(to));
      if (numberFrame) cancelAnimationFrame(numberFrame);
      if (from === to) {
        quoteTotal.textContent = new Intl.NumberFormat("tr-TR").format(to);
        return;
      }
      var start = performance.now();
      var duration = 520;
      var step = function (now) {
        var t = clamp((now - start) / duration, 0, 1);
        var eased = 1 - Math.pow(1 - t, 3);
        var value = Math.round(from + (to - from) * eased);
        quoteTotal.textContent = new Intl.NumberFormat("tr-TR").format(value);
        if (t < 1) numberFrame = requestAnimationFrame(step);
      };
      numberFrame = requestAnimationFrame(step);
      window.setTimeout(function () {
        if (quoteTotal.getAttribute("data-value") !== String(to)) return;
        if (numberFrame) cancelAnimationFrame(numberFrame);
        quoteTotal.textContent = new Intl.NumberFormat("tr-TR").format(to);
      }, 600);
    }

    function updateConfig() {
      var c = currentConfig();
      var pct = ((c.pages - 1) / 29) * 100;
      pageRange.style.setProperty("--p", pct + "%");
      $("#pageValue").textContent = c.pages;
      var diff = c.pages - c.type.included;
      $("#pageDesc").textContent = diff > 0
        ? c.type.name + " pakette " + c.type.included + " sayfa dahil, +" + diff + " sayfa"
        : c.type.name + " pakette " + c.type.included + " sayfa dahil";

      animateTotal(c.total);
      $("#rowBase").textContent = fmt(c.type.base);
      $("#rowPages").textContent = fmt(c.extraPagePrice);
      $("#rowExtras").textContent = fmt(c.extrasPrice);
      $("#rowDomain").textContent = c.domainDisplay;

      var level = c.total < 12000 ? "Ekonomik" : c.total < 26000 ? "Dengeli" : "Premium";
      quoteLevel.textContent = level;
      var marker = clamp(((c.total - 4000) / (50000 - 4000)) * 100, 3, 97);
      quoteMarker.style.left = marker + "%";

      $$(".type-option", configForm).forEach(function (label) {
        var input = $("input", label);
        label.classList.toggle("is-checked", input.checked);
      });
      $$(".extra", configForm).forEach(function (label) {
        var input = $("input", label);
        label.classList.toggle("is-checked", input.checked);
      });
      $$(".domain", configForm).forEach(function (label) {
        var input = $("input", label);
        label.classList.toggle("is-checked", input.checked);
      });

      var paytr = $('input[name="extra"][value="odeme"]', configForm);
      var paytrNote = $("#paytrNote");
      if (paytrNote) paytrNote.hidden = !(paytr && paytr.checked);

      var extrasText = c.extras.length ? c.extras.map(function (item) { return item.label; }).join(", ") : "Yok";
      var msg = "Merhaba, paketimi kendim oluşturdum.\n\n" +
        "Site türü: " + c.type.name + "\n" +
        "Sayfa sayısı: " + c.pages + "\n" +
        "Ekstralar: " + extrasText + "\n" +
        "Alan adı: " + c.domainName + (c.skipDomain ? " (mevcut alan adı)" : c.domainPrice ? " (" + fmt(c.domainPrice) + "/yıl)" : "") + "\n" +
        "Tahmini toplam: " + fmt(c.total) + "\n\n" +
        "Detayları birlikte netleştirebilir miyiz?";
      quoteCta.href = "https://wa.me/905310898144?text=" + encodeURIComponent(msg);

      var configStatus = $("#configStatus");
      if (configStatus) {
        configStatus.textContent = "Tahmini toplam " + fmt(c.total) + ". " + c.type.name + ", " +
          c.pages + " sayfa, " + c.extras.length + " ekstra, " + c.domainName +
          (c.skipDomain ? ", mevcut alan adı kullanılacak." : c.domainPrice ? ", alan adı " + fmt(c.domainPrice) + " yıllık." : ".");
      }
    }

    configForm.addEventListener("change", updateConfig);
    configForm.addEventListener("input", function (e) {
      if (e.target === pageRange) updateConfig();
    });
    updateConfig();
  }

  /* -------------------------------------------------------
     Process — pinned scroll
     ------------------------------------------------------- */
  var processPin = $("#processPin");
  var processFill = $("#processFill");
  var processSteps = $$(".process-step");
  var processTicking = false;

  function updateProcess() {
    if (!processPin || !processFill || !processSteps.length) return;
    if (window.innerWidth <= 900) {
      processFill.style.width = "100%";
      return;
    }
    var rect = processPin.getBoundingClientRect();
    var travel = processPin.offsetHeight - window.innerHeight;
    var progress = travel > 0 ? clamp(-rect.top / travel, 0, 1) : 0;
    processFill.style.width = (progress * 100) + "%";
    var active = Math.min(processSteps.length - 1, Math.floor(progress * processSteps.length));
    applyProcessState(active);
  }

  function applyProcessState(active) {
    processSteps.forEach(function (step, i) {
      step.classList.toggle("is-active", i === active);
      step.classList.toggle("is-done", i < active);
    });
  }

  function requestProcess() {
    if (processTicking) return;
    processTicking = true;
    requestAnimationFrame(function () {
      updateProcess();
      processTicking = false;
    });
  }

  if (processPin) {
    window.addEventListener("scroll", requestProcess, { passive: true });
    window.addEventListener("resize", requestProcess);
    updateProcess();
  }

  if (processSteps.length && "IntersectionObserver" in window) {
    var mobileStepObserver = new IntersectionObserver(function (entries) {
      if (window.innerWidth > 900) return;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var index = processSteps.indexOf(entry.target);
        applyProcessState(index);
      });
    }, { rootMargin: "-38% 0px -45% 0px", threshold: 0 });
    processSteps.forEach(function (step) { mobileStepObserver.observe(step); });
  }

  /* -------------------------------------------------------
     FAQ accordion
     ------------------------------------------------------- */
  var faqButtons = $$(".faq-item__q");
  faqButtons.forEach(function (button) {
    var panel = document.getElementById(button.getAttribute("aria-controls"));
    var item = button.closest(".faq-item");
    if (panel) panel.setAttribute("aria-hidden", "true");
    button.addEventListener("click", function () {
      var isOpen = button.getAttribute("aria-expanded") === "true";
      faqButtons.forEach(function (other) {
        var otherPanel = document.getElementById(other.getAttribute("aria-controls"));
        other.setAttribute("aria-expanded", "false");
        other.closest(".faq-item").classList.remove("is-open");
        if (otherPanel) otherPanel.setAttribute("aria-hidden", "true");
      });
      if (!isOpen) {
        button.setAttribute("aria-expanded", "true");
        item.classList.add("is-open");
        if (panel) panel.setAttribute("aria-hidden", "false");
      }
    });
  });

  /* -------------------------------------------------------
     Contact form → WhatsApp
     ------------------------------------------------------- */
  var contactForm = $("#contactForm");
  var formStatus = $("#formStatus");
  if (contactForm) {
    contactForm.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }
      var data = new FormData(contactForm);
      var lines = [
        "Merhaba, web sitesi teklifi almak istiyorum.",
        "",
        "Ad soyad: " + String(data.get("name") || "").trim(),
        "Telefon: " + String(data.get("phone") || "").trim(),
        "Firma: " + String(data.get("company") || "").trim(),
        "Paket: " + String(data.get("package") || "").trim(),
        "Proje: " + String(data.get("message") || "").trim()
      ];
      if (!String(data.get("company") || "").trim()) lines.splice(4, 1);
      var url = "https://wa.me/905310898144?text=" + encodeURIComponent(lines.join("\n"));
      window.open(url, "_blank", "noopener");
      if (formStatus) {
        formStatus.textContent = "WhatsApp penceresi açıldı. Mesajı göndererek teklifinizi iletebilirsiniz.";
      }
    });
  }

  /* Select plan → preselect in contact form */
  var packageSelect = $("#cfPackage");
  document.addEventListener("click", function (e) {
    var trigger = e.target.closest("[data-select-plan]");
    if (!trigger || !packageSelect) return;
    var planName = trigger.getAttribute("data-select-plan");
    Array.prototype.forEach.call(packageSelect.options, function (option) {
      if (option.text === planName) packageSelect.value = option.value;
    });
    if (formStatus) {
      formStatus.textContent = planName + " paketi seçildi. Bilgilerinizi tamamlayın.";
    }
  });

  /* -------------------------------------------------------
     Instagram tab: entrance prompt, retires at "Neden Retek"
     ------------------------------------------------------- */
  var igFloat = $("#igFloat");
  var retekSection = $("#neden-biz");
  if (igFloat && retekSection) {
    var igRetired = false;
    var retireInstagram = function () {
      if (igRetired) return;
      igRetired = true;
      igFloat.classList.add("is-hidden");
      igFloat.setAttribute("aria-hidden", "true");
      igFloat.setAttribute("tabindex", "-1");
      window.removeEventListener("scroll", onIgScroll);
    };
    var onIgScroll = function () {
      if (retekSection.getBoundingClientRect().top < window.innerHeight * 0.92) retireInstagram();
    };
    window.addEventListener("scroll", onIgScroll, { passive: true });
    onIgScroll();

    if ("IntersectionObserver" in window) {
      var igObserver = new IntersectionObserver(function (entries) {
        if (entries.some(function (entry) { return entry.isIntersecting; })) retireInstagram();
      }, { threshold: 0.05, rootMargin: "0px 0px -8% 0px" });
      igObserver.observe(retekSection);
    }
  }

  /* -------------------------------------------------------
     Nav scrollspy
     ------------------------------------------------------- */
  var navLinks = $$(".nav a[href^='#']");
  if (navLinks.length && "IntersectionObserver" in window) {
    var linkFor = {};
    navLinks.forEach(function (link) {
      var id = link.getAttribute("href").slice(1);
      var section = document.getElementById(id);
      if (section) linkFor[id] = link;
    });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) { link.classList.remove("is-active"); });
        var link = linkFor[entry.target.id];
        if (link) link.classList.add("is-active");
      });
    }, { rootMargin: "-42% 0px -52% 0px", threshold: 0 });
    Object.keys(linkFor).forEach(function (id) {
      var section = document.getElementById(id);
      if (section) spy.observe(section);
    });
  }
})();

