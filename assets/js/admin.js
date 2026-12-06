/* Retek — admin content editor */
(function () {
  "use strict";

  var TEXT_LABELS = {
    heroLine1: "Hero başlık · 1. satır",
    heroLine2: "Hero başlık · 2. satır",
    heroLine3: "Hero başlık · 3. satır",
    heroLead: "Hero açıklaması",
    packagesLead: "Paketler açıklaması",
    refsHeading: "Referanslar başlığı",
    refsLead: "Referanslar açıklaması",
    analysisHeading: "Analiz başlığı",
    analysisLead: "Analiz açıklaması",
    contactHeading: "İletişim başlığı"
  };

  var loginView = document.getElementById("loginView");
  var appView = document.getElementById("appView");
  var loginForm = document.getElementById("loginForm");
  var passwordInput = document.getElementById("adminPassword");
  var loginStatus = document.getElementById("loginStatus");
  var logoutBtn = document.getElementById("logoutBtn");
  var textFields = document.getElementById("textFields");
  var refFields = document.getElementById("refFields");
  var addRefBtn = document.getElementById("addRefBtn");
  var saveBtn = document.getElementById("saveBtn");
  var saveBtnBottom = document.getElementById("saveBtnBottom");
  var saveStatus = document.getElementById("saveStatus");
  var updatedAt = document.getElementById("updatedAt");
  var currentContent = null;

  function setStatus(el, state, message) {
    if (!el) return;
    el.setAttribute("data-state", state || "");
    el.textContent = message || "";
  }

  function api(url, options) {
    return fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: {
        Accept: "application/json",
        ...(options && options.headers ? options.headers : {})
      }
    }).then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok || !data.ok) {
          var error = new Error(data.error || "İşlem tamamlanamadı.");
          error.data = data;
          error.status = response.status;
          throw error;
        }
        return data;
      });
    });
  }

  function showLogin() {
    loginView.hidden = false;
    appView.hidden = true;
    logoutBtn.hidden = true;
    if (passwordInput) passwordInput.focus();
  }

  function showApp() {
    loginView.hidden = true;
    appView.hidden = false;
    logoutBtn.hidden = false;
  }

  function field(labelText, input) {
    var label = document.createElement("label");
    label.className = "admin-field";
    var span = document.createElement("span");
    span.textContent = labelText;
    label.appendChild(span);
    label.appendChild(input);
    return label;
  }

  function textInput(value, placeholder) {
    var input = document.createElement("input");
    input.type = "text";
    input.value = value || "";
    if (placeholder) input.placeholder = placeholder;
    return input;
  }

  function textArea(value, placeholder) {
    var area = document.createElement("textarea");
    area.value = value || "";
    if (placeholder) area.placeholder = placeholder;
    return area;
  }

  function renderTexts(texts) {
    textFields.innerHTML = "";
    Object.keys(TEXT_LABELS).forEach(function (key) {
      var input;
      if (key === "heroLine1" || key === "heroLine2" || key === "heroLine3" || key === "contactHeading") {
        input = textInput(texts[key], "");
      } else {
        input = textArea(texts[key], "");
      }
      input.setAttribute("data-text-key", key);
      input.maxLength = 1600;
      textFields.appendChild(field(TEXT_LABELS[key], input));
    });
  }

  function refRow(ref, index) {
    var row = document.createElement("div");
    row.className = "admin-ref";

    var top = document.createElement("div");
    top.className = "admin-ref__top";
    var title = document.createElement("span");
    title.className = "admin-ref__title";
    title.textContent = "Referans " + (index + 1);
    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-ref__remove";
    remove.textContent = "Kaldır";
    remove.addEventListener("click", function () {
      row.remove();
      renumberRefs();
    });
    top.appendChild(title);
    top.appendChild(remove);

    var grid = document.createElement("div");
    grid.className = "admin-ref__grid";

    var name = textInput(ref.title, "Marka adı");
    name.setAttribute("data-ref-field", "title");
    var tag = textInput(ref.tag, "Kategori / etiket");
    tag.setAttribute("data-ref-field", "tag");
    var url = textInput(ref.url, "https://...");
    url.setAttribute("data-ref-field", "url");
    var desc = textArea(ref.description, "Kısa açıklama");
    desc.setAttribute("data-ref-field", "description");
    var image = textInput(ref.image, "assets/img/refs/... veya https://...");
    image.setAttribute("data-ref-field", "image");

    var descField = field("Açıklama", desc);
    descField.className += " admin-field--wide";
    var imageField = field("Görsel yolu / URL", image);
    imageField.className += " admin-field--wide";

    grid.appendChild(field("Marka adı", name));
    grid.appendChild(field("Etiket", tag));
    grid.appendChild(field("Site adresi", url));
    grid.appendChild(descField);
    grid.appendChild(imageField);

    row.appendChild(top);
    row.appendChild(grid);
    return row;
  }

  function renumberRefs() {
    Array.prototype.forEach.call(refFields.querySelectorAll(".admin-ref"), function (row, index) {
      var title = row.querySelector(".admin-ref__title");
      if (title) title.textContent = "Referans " + (index + 1);
    });
  }

  function renderRefs(refs) {
    refFields.innerHTML = "";
    (refs || []).forEach(function (ref, index) {
      refFields.appendChild(refRow(ref, index));
    });
  }

  function renderContent(content) {
    currentContent = content;
    renderTexts(content.texts || {});
    renderRefs(content.refs || []);
    if (updatedAt) {
      updatedAt.textContent = content.updatedAt
        ? new Date(content.updatedAt).toLocaleString("tr-TR")
        : "Henüz kaydedilmedi";
    }
  }

  function loadContent() {
    return api("/api/admin/content").then(function (data) {
      renderContent(data.content);
      showApp();
    });
  }

  function collectContent() {
    var texts = {};
    Array.prototype.forEach.call(textFields.querySelectorAll("[data-text-key]"), function (input) {
      texts[input.getAttribute("data-text-key")] = input.value;
    });

    var refs = [];
    Array.prototype.forEach.call(refFields.querySelectorAll(".admin-ref"), function (row) {
      var ref = {};
      Array.prototype.forEach.call(row.querySelectorAll("[data-ref-field]"), function (input) {
        ref[input.getAttribute("data-ref-field")] = input.value.trim();
      });
      if (ref.title || ref.url) refs.push(ref);
    });

    return { texts: texts, refs: refs };
  }

  function save() {
    var payload = collectContent();
    var buttons = [saveBtn, saveBtnBottom].filter(Boolean);
    buttons.forEach(function (button) { button.disabled = true; });
    setStatus(saveStatus, "", "Kaydediliyor…");

    api("/api/admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (data) {
        renderContent(data.content);
        setStatus(saveStatus, "ok", "Kaydedildi. Değişiklikler sitede görünecek.");
      })
      .catch(function (error) {
        setStatus(saveStatus, "error", error.message || "Kaydedilemedi.");
      })
      .then(function () {
        buttons.forEach(function (button) { button.disabled = false; });
      });
  }

  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var password = passwordInput.value;
    if (!password) {
      setStatus(loginStatus, "error", "Şifreyi yazın.");
      return;
    }
    setStatus(loginStatus, "", "Giriş yapılıyor…");
    api("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: password })
    })
      .then(function () {
        passwordInput.value = "";
        setStatus(loginStatus, "", "");
        return loadContent();
      })
      .catch(function (error) {
        setStatus(loginStatus, "error", error.message || "Giriş yapılamadı.");
      });
  });

  logoutBtn.addEventListener("click", function () {
    api("/api/admin/logout", { method: "POST" })
      .catch(function () {})
      .then(function () {
        currentContent = null;
        showLogin();
      });
  });

  addRefBtn.addEventListener("click", function () {
    var index = refFields.querySelectorAll(".admin-ref").length;
    refFields.appendChild(
      refRow(
        {
          title: "",
          tag: "",
          description: "",
          url: "https://",
          image: "assets/img/refs/"
        },
        index
      )
    );
  });

  if (saveBtn) saveBtn.addEventListener("click", save);
  if (saveBtnBottom) saveBtnBottom.addEventListener("click", save);

  api("/api/admin/session")
    .then(function (data) {
      if (data.authenticated) return loadContent();
      showLogin();
      return null;
    })
    .catch(function () {
      showLogin();
    });
})();
