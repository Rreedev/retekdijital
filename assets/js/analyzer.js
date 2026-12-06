/* Retek — free SEO/GEO analyzer */
(function () {
  "use strict";

  var form = document.getElementById("analyzeForm");
  var input = document.getElementById("analyzeUrl");
  var honeypot = form ? form.querySelector('input[name="website"]') : null;
  var startedAtInput = document.getElementById("analyzeStartedAt");
  var statusBox = document.getElementById("analyzeStatus");
  var statusText = statusBox ? statusBox.querySelector("p") : null;
  var results = document.getElementById("analyzeResults");
  var submit = form ? form.querySelector('button[type="submit"]') : null;
  var currentFilter = "all";
  var lastChecks = [];

  if (!form || !input || !statusBox || !results) return;

  if (startedAtInput) startedAtInput.value = String(Date.now());

  function setStatus(state, message) {
    statusBox.setAttribute("data-state", state);
    if (statusText) statusText.textContent = message;
  }

  function setLoading(loading) {
    form.classList.toggle("is-loading", loading);
    if (submit) {
      submit.disabled = loading;
      submit.firstChild.textContent = loading ? "Analiz ediliyor… " : "Analiz et ";
    }
  }

  function setScore(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = String(value);
  }

  function scoreLabel(value) {
    if (value >= 85) return "Güçlü";
    if (value >= 70) return "İyi";
    if (value >= 50) return "Geliştirilmeli";
    return "Zayıf";
  }

  function renderChecks(checks) {
    var list = document.getElementById("checksList");
    if (!list) return;
    lastChecks = checks || [];
    list.innerHTML = "";

    var filtered = lastChecks.filter(function (check) {
      return currentFilter === "all" || check.category === currentFilter;
    });

    if (!filtered.length) {
      var empty = document.createElement("p");
      empty.className = "checks-empty";
      empty.textContent = "Bu filtrede bulgu yok.";
      list.appendChild(empty);
      return;
    }

    filtered.forEach(function (check) {
      var item = document.createElement("article");
      item.className = "check-item check-item--" + check.status;

      var icon = document.createElement("span");
      icon.className = "check-item__icon";
      icon.textContent = check.status === "pass" ? "✓" : check.status === "warn" ? "!" : "×";

      var body = document.createElement("div");
      body.className = "check-item__body";

      var top = document.createElement("div");
      top.className = "check-item__top";
      var label = document.createElement("h4");
      label.textContent = check.label;
      var cat = document.createElement("span");
      cat.className = "check-item__cat";
      cat.textContent = check.category.toUpperCase();
      top.appendChild(label);
      top.appendChild(cat);

      var detail = document.createElement("p");
      detail.textContent = check.detail;

      body.appendChild(top);
      body.appendChild(detail);
      if (check.status !== "pass" && check.fix) {
        var fix = document.createElement("p");
        fix.className = "check-item__fix";
        fix.textContent = "Öneri: " + check.fix;
        body.appendChild(fix);
      }

      item.appendChild(icon);
      item.appendChild(body);
      list.appendChild(item);
    });
  }

  function renderResult(data) {
    var scores = data.scores || {};
    var seo = Number(scores.seo) || 0;
    var geo = Number(scores.geo) || 0;
    var overall = Number(scores.overall) || 0;

    var title = document.getElementById("resultTitle");
    if (title) title.textContent = data.finalUrl ? new URL(data.finalUrl).hostname : "Site analizi";
    var urlEl = document.getElementById("resultUrl");
    if (urlEl) urlEl.textContent = data.finalUrl || data.url || "";
    var cached = document.getElementById("resultCached");
    if (cached) cached.hidden = !data.cached;

    setScore("overallScore", overall);
    setScore("seoScore", seo);
    setScore("geoScore", geo);

    var ring = document.getElementById("overallRing");
    if (ring) ring.style.setProperty("--score", String(overall));
    var seoBar = document.getElementById("seoBar");
    if (seoBar) seoBar.style.width = seo + "%";
    var geoBar = document.getElementById("geoBar");
    if (geoBar) geoBar.style.width = geo + "%";

    var seoText = document.getElementById("seoText");
    if (seoText) seoText.textContent = scoreLabel(seo) + " · " + seo + "/100";
    var geoText = document.getElementById("geoText");
    if (geoText) geoText.textContent = scoreLabel(geo) + " · " + geo + "/100";

    var ai = data.ai || {};
    var summary = document.getElementById("aiSummary");
    var priorities = document.getElementById("aiPriorities");
    var wins = document.getElementById("aiWins");
    var checks = data.checks || [];
    var failed = checks.filter(function (check) { return check.status === "fail"; });
    var warned = checks.filter(function (check) { return check.status === "warn"; });
    var priorityList = (ai.priorities && ai.priorities.length)
      ? ai.priorities
      : failed.slice(0, 4).map(function (check) { return check.label + " — " + check.fix; });
    var winList = (ai.quickWins && ai.quickWins.length)
      ? ai.quickWins
      : warned.slice(0, 3).map(function (check) { return check.label + " — " + check.fix; });

    if (summary) {
      summary.textContent =
        ai.summary ||
        (ai.available
          ? "AI yorumu alınamadı; puanlar deterministik kontrollerden oluşuyor."
          : "AI yorumu şu an kapalı. Puanlar ve bulgular deterministik kontrollerden oluşuyor.");
    }
    if (priorities) {
      priorities.innerHTML = "";
      priorityList.slice(0, 5).forEach(function (text) {
        var li = document.createElement("li");
        li.textContent = text;
        priorities.appendChild(li);
      });
      if (!priorityList.length) {
        var empty = document.createElement("li");
        empty.textContent = "Kritik bir eksik bulunmadı.";
        priorities.appendChild(empty);
      }
    }
    if (wins) {
      wins.innerHTML = "";
      winList.slice(0, 5).forEach(function (text) {
        var li = document.createElement("li");
        li.textContent = text;
        wins.appendChild(li);
      });
      if (!winList.length) {
        var emptyWin = document.createElement("li");
        emptyWin.textContent = "Hızlı kazanım önerisi yok.";
        wins.appendChild(emptyWin);
      }
    }

    renderChecks(data.checks || []);
    results.hidden = false;
    results.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function analyze() {
    var value = String(input.value || "").trim();
    if (!value) {
      setStatus("error", "Önce bir site adresi yazın.");
      input.focus();
      return;
    }
    if (!/^https?:\/\//i.test(value)) value = "https://" + value;
    var parsed;
    try {
      parsed = new URL(value);
    } catch (error) {
      setStatus("error", "Geçerli bir site adresi yazın. Örnek: firma.com");
      return;
    }
    if (!parsed.hostname.includes(".")) {
      setStatus("error", "Uzantılı bir alan adı yazın. Örnek: firma.com");
      return;
    }

    setLoading(true);
    setStatus("loading", "Site taranıyor, SEO ve GEO sinyalleri çıkarılıyor…");
    if (results) results.hidden = true;

    fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        url: value,
        website: honeypot ? honeypot.value : "",
        startedAt: Number(startedAtInput ? startedAtInput.value : Date.now())
      })
    })
      .then(function (response) {
        return response.json().then(function (data) {
          return { response: response, data: data };
        });
      })
      .then(function (result) {
        var data = result.data || {};
        if (!result.response.ok || !data.ok) {
          var message = data.error || "Analiz tamamlanamadı.";
          if (data.retryAfter) {
            var minutes = Math.max(1, Math.ceil(Number(data.retryAfter) / 60));
            message += " (" + minutes + " dakika sonra tekrar deneyin.)";
          }
          setStatus("error", message);
          return;
        }
        setStatus("ok", "Analiz tamamlandı. Sonuçlar aşağıda.");
        renderResult(data);
      })
      .catch(function () {
        setStatus("error", "Analiz servisine ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.");
      })
      .then(function () {
        setLoading(false);
      });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    analyze();
  });

  document.querySelectorAll(".checks-filter button").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll(".checks-filter button").forEach(function (item) {
        item.classList.remove("is-active");
      });
      button.classList.add("is-active");
      currentFilter = button.getAttribute("data-filter") || "all";
      renderChecks(lastChecks);
    });
  });

  var params = new URLSearchParams(window.location.search);
  var site = params.get("site");
  if (site) {
    input.value = site;
    window.setTimeout(analyze, 1500);
  }
})();
