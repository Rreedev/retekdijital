/* Retek — admin-edited content hydration */
(function () {
  "use strict";

  var safeUrl = function (value) {
    try {
      var url = new URL(value, window.location.href);
      return /^https?:$/.test(url.protocol) ? url.href : "";
    } catch (e) {
      return "";
    }
  };

  var safeImage = function (value) {
    var raw = String(value || "").trim();
    if (!raw) return "";
    if (raw.charAt(0) === "/" || raw.indexOf("assets/") === 0) return raw;
    return safeUrl(raw);
  };

  function applyTexts(texts) {
    if (!texts || typeof texts !== "object") return;
    document.querySelectorAll("[data-content]").forEach(function (el) {
      var key = el.getAttribute("data-content");
      if (!key || typeof texts[key] !== "string") return;
      var value = texts[key].trim();
      if (!value) return;
      el.textContent = value;
    });
  }

  function renderRefs(refs) {
    var grid = document.querySelector("#refsGrid");
    if (!grid || !Array.isArray(refs) || !refs.length) return;

    grid.innerHTML = "";
    refs.forEach(function (ref) {
      var url = safeUrl(ref.url);
      var image = safeImage(ref.image);
      if (!url || !image || !ref.title) return;

      var card = document.createElement("a");
      card.className = "ref-card";
      card.href = url;
      card.target = "_blank";
      card.rel = "noopener";

      var media = document.createElement("span");
      media.className = "ref-card__media";

      var img = document.createElement("img");
      img.src = image;
      img.alt = ref.title + " sitesi ekran görüntüsü";
      img.width = 1280;
      img.height = 800;
      img.loading = "lazy";

      var open = document.createElement("span");
      open.className = "ref-card__open";
      open.innerHTML = '<svg class="icon"><use href="#i-arrow-up"/></svg>';

      media.appendChild(img);
      media.appendChild(open);

      var body = document.createElement("span");
      body.className = "ref-card__body";

      var tag = document.createElement("span");
      tag.className = "ref-card__tag";
      tag.textContent = ref.tag || "Referans";

      var name = document.createElement("strong");
      name.className = "ref-card__name";
      name.textContent = ref.title;

      var desc = document.createElement("span");
      desc.className = "ref-card__desc";
      desc.textContent = ref.description || "";

      body.appendChild(tag);
      body.appendChild(name);
      if (ref.description) body.appendChild(desc);

      card.appendChild(media);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  fetch("/api/content", { headers: { Accept: "application/json" } })
    .then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(function (data) {
      if (!data || !data.ok || !data.content) return;
      applyTexts(data.content.texts);
      renderRefs(data.content.refs);
      document.documentElement.setAttribute("data-content-ready", "true");
    })
    .catch(function () {
      /* Static defaults stay visible if the content API is unavailable. */
    });
})();
