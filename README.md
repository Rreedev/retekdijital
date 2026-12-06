# Retek — Kurumsal Web Tasarım

Retek için hazırlanmış, iki sayfalık kurumsal web sitesi. GSAP + ScrollTrigger ve Lenis yerel olarak projeye dahildir; dışarıdan yalnızca Google Fonts yüklenir.

## Sayfalar

- `index.html` — Ana sayfa: hero, neden websitesi, sürekli akan faydalar, neden Retek, paketler, paketini kendin yap, süreç, SSS ve iletişim.
- `hakkinda.html` — Ayrı “Hakkında” sayfası.

## Öne çıkanlar

- **Hero:** Otomatik dönen, sürüklenebilir, duraklatılabilir ve sayfa kaydırıldıkça ilerleyen örnek site destesi.
- **Faydalar:** Kesintisiz akan yatay kart şeridi. Kendiliğinden döner; sayfa kaydırıldığında hız ve eğim (skew) kaydırma hızına tepki verir. Duraklatma düğmesi vardır.
- **Neden Retek:** Kaydırdıkça değişen, tam ekran pinlenmiş beş özellik sahnesi (Hız, panel, mobil, SSL, destek). Arka plandaki dev “HIZ” kelimesi kaldırıldı.
- **Paketler:** Paketler solda; bir paketin üzerine gelindiğinde sağdaki koyu panelde açıklama ve kapsam açılır.
- **Paketini kendin yap:** Site türü, sayfa sayısı, ekstralar ve alan adı seçimleriyle canlı fiyat hesabı. Alan adı paketlere dahil değildir. Uzantısız yazımda `.com`, `.com.tr`, `.tr`, `.net` fiyatlarıyla önerilir; maliyet/orijinal fiyat gösterilmez. Klasik `.com` 750 ₺’dir.
- **Referanslar:** `rree.site`, `senparke.com.tr`, `matekgrup.com` ve `senparke.com.tr/tahasenyapi/` için görselli, düzenlenebilir referans kartları.
- **Ücretsiz SEO & GEO analizi:** `/analiz` sayfası; teknik SEO ve GEO sinyallerini puanlar, DeepSeek yorumunu sunucu tarafında ekler.
- **Yönetici paneli:** `/admin` üzerinden referanslar ve seçili metinler düzenlenir; içerik Cloudflare KV’de saklanır.
- **Logo:** Yüklenen RETEK logosundan üretilen açık/koyu wordmark ve “illüzyon R” filigranı.
- **Süreç:** Kaydırdıkça ilerleyen dört adımlı zaman çizelgesi.
- **İkonlar:** Tutarlı, yüksek kaliteli Lucide çizgi ikon seti.
- **Tipografi:** EGSU’nun kullandığı **Syne** (başlıklar) + **Manrope** (metin). Serif/italik başlık kullanılmıyor.
- **Hakkında:** Ana sayfadaki kısa bilgi kaldırıldı; ayrı sayfaya taşındı.
- **Erişilebilirlik:** Klavye ile kullanılabilir menü, sekmeler ve akordeon; görünür odak halkaları; 44 px dokunma hedefleri; hero ve faydalar şeridinde duraklatma.

## Çalıştırma

Doğrudan `index.html` dosyasını açabilirsiniz. Yerel sunucu için proje klasöründe:

```bash
node server.mjs
```

Ardından **http://localhost:4173** adresini açın. Alan adı fiyat kontrolü `/api/domain-check` uç noktasını kullanır; yerelde bunu `server.mjs`, Cloudflare Pages üzerinde `functions/api/domain-check.js` karşılar. Farklı port için:

```powershell
$env:PORT=4174; node server.mjs
```

## Yayın — Cloudflare Pages + GitHub

- GitHub: **https://github.com/Rreedev/retekdijital**
- Cloudflare Pages projesi: **retekdijital-preview** (Direct Upload)
- Önizleme: **https://retekdijital-preview.pages.dev**
- Canlı adres: **https://retekdjital.com** (DNS bekliyor)

Cloudflare Pages ayarları:

| Ayar | Değer |
| --- | --- |
| Git sağlayıcı | GitHub |
| Repo | `Rreedev/retekdijital` |
| Production branch | `main` |
| Framework preset | None |
| Build command | boş |
| Build output directory | `.` |
| Functions directory | `functions` (otomatik) |

### Kurulum durumu

- [x] GitHub deposu oluşturuldu ve kod yüklendi.
- [x] Cloudflare Pages Function (`/api/domain-check`) yerelde ve deploy paketinde çalışıyor.
- [x] `retekdijital-preview` Direct Upload projesi yayınlandı.
- [x] `retekdjital.com` ve `www.retekdjital.com` projeye custom domain olarak eklendi.
- [x] `retekdjital.com` Cloudflare zone’u oluşturuldu (pending).
- [x] `@` ve `www` CNAME kayıtları `retekdijital-preview.pages.dev` adresine eklendi (proxied).
- [ ] Registrar panelinde nameserver’ların `cameron.ns.cloudflare.com` ve `sasha.ns.cloudflare.com` olarak güncellenmesi.
- [ ] Cloudflare Workers & Pages GitHub App kurulumu/yetkilendirmesi.
- [ ] Git entegrasyonlu `retekdijital` Pages projesinin oluşturulması.
- [ ] SSL sertifikasının otomatik verilmesi ve `www` → apex yönlendirmesi.

Cloudflare DNS:

- Zone: `retekdjital.com` (Cloudflare, **pending**).
- Nameserver’lar: `cameron.ns.cloudflare.com`, `sasha.ns.cloudflare.com`.
- `@` CNAME → `retekdijital-preview.pages.dev` (proxied).
- `www` CNAME → `retekdijital-preview.pages.dev` (proxied).
- `www` → apex yönlendirmesi için Cloudflare **Redirect Rules** kullanılır; Pages `_redirects` dosyası yalnızca göreli yolları kabul eder.
- SSL/TLS modu **Full (strict)** olmalıdır.
- Alan adının registrar panelindeki nameserver’ları yukarıdaki Cloudflare NS’lerine yönlendirilmelidir.

> `retekdjital.com` ICANN/Verisign’da kayıtlı ve aktif. Ancak registrar’daki mevcut NS’ler (`karina` / `venkat`) silinen yanlış zone’a işaret ediyor. Yeni doğru zone’un NS’leri `cameron.ns.cloudflare.com` ve `sasha.ns.cloudflare.com`; registrar panelinde bunlar kaydedilmeden alan adı çözülmez.

Cloudflare ortamını yerelde denemek için:

```bash
npm run pages:dev
```

Yerel fonksiyonlar `.dev.vars` dosyasındaki `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` ve varsa `DEEPSEEK_API_KEY` değerlerini kullanır. `.dev.vars` git’e eklenmez.

### Yönetici paneli

- Adres: `/admin`
- Şifre: Cloudflare secret `ADMIN_PASSWORD` (repoda tutulmaz).
- Oturum: HMAC imzalı, `HttpOnly`, `SameSite=Strict` çerez; 8 saat.
- Giriş denemesi: IP başına 15 dakikada 5.
- İçerik: `RETEK_CONTENT` KV namespace’i, `site:content` anahtarı.

### SEO & GEO analizi

- Adres: `/analiz`
- API: `POST /api/analyze`
- Deterministik kontroller: title, meta, H1/H2, canonical, schema, sitemap, HTTPS/HSTS, görsel alt metinleri, AI tarayıcı erişimi, `llms.txt`, E-E-A-T ve içerik derinliği.
- DeepSeek: `DEEPSEEK_API_KEY` tanımlıysa yorum ve öncelik listesi üretir; anahtar tarayıcıya gitmez.
- Güvenlik: IP başına saatte 2 / günde 5 analiz, saatte global 20 ve günde 50 analiz, 12 saat sonuç önbelleği, aynı URL için kilit, honeypot, aynı origin kontrolü, URL/SSRF doğrulaması ve 320 KB HTML limiti. Önbellekten dönen sonuçlar kotayı tüketmez.

DeepSeek anahtarını eklemek için:

```bash
npx wrangler pages secret put DEEPSEEK_API_KEY --project-name retekdijital-preview
```

Site kendi SEO/GEO puanını yerelde ölçmek için:

```bash
node scripts/analyze-local.mjs http://127.0.0.1:4173/
```

## Yapı

```text
retekdijital/
├─ index.html
├─ hakkinda.html
├─ analiz.html             # SEO & GEO analiz sayfası
├─ admin.html              # yönetici paneli
├─ server.mjs              # yerel Node sunucusu
├─ functions/
│  ├─ api/domain-check.js
│  ├─ api/domain-suggest.js
│  ├─ api/content.js
│  ├─ api/analyze.js
│  └─ api/admin/*.js       # login, logout, session, content
├─ lib/
│  ├─ natro.js             # Natro fiyat/müsaitlik + TLD önerisi
│  ├─ domain-prices.js     # Natro fiyat tablosu (yedek)
│  ├─ analyze.js           # SEO/GEO motoru
│  ├─ http.js              # oturum/yanıt yardımcıları
│  ├─ rate-limit.js        # KV tabanlı kota
│  ├─ content.js           # KV içerik deposu
│  └─ content-defaults.js
├─ scripts/analyze-local.mjs
├─ assets/
│  ├─ css/style.css
│  ├─ css/theme.css
│  ├─ css/admin.css
│  ├─ js/main.js
│  ├─ js/motion.js
│  ├─ js/content.js
│  ├─ js/analyzer.js
│  ├─ js/admin.js
│  ├─ vendor/gsap.min.js
│  ├─ vendor/ScrollTrigger.min.js
│  ├─ vendor/lenis.min.js
│  └─ img/ (logo, R filigranı, referans görselleri, og.png)
├─ llms.txt
├─ _headers
├─ _redirects
├─ robots.txt
├─ sitemap.xml
├─ wrangler.toml
└─ README.md
```

## Renk paleti

| Rol | HEX | Kullanım |
| --- | --- | --- |
| Vurgu (primary) | `#CCFF00` | Butonlar, rozetler, aktif linkler |
| Dark arka plan | `#121212` | Hero, reel, paket detayı, config, footer |
| Light arka plan | `#F9F9FB` | Açık bölümler |
| Kart yüzeyi | `#FFFFFF` | Kartlar, formlar |
| Tipografi (dark) | `#FFFFFF` | Koyu zemin metni |
| Tipografi (light) | `#111111` | Açık zemin metni |

> Açık zemin metni, mavi tonu tamamen kaldırmak için `#111111` olarak kullanılır.

Tipografi: **Syne** (600–800, display) + **Manrope** (400–700, metin).

## İletişim bilgileri

- Telefon / WhatsApp: **0531 089 81 44**
- Konum: **İstanbul, Avrupa**
- Çalışma saatleri: **Hafta içi 09:00–18:00**
- E-posta: bilinçli olarak eklenmedi.

## Notlar

- İletişim formu sunucuya veri göndermez; girilen bilgilerden bir WhatsApp mesajı oluşturur.
- Paket ve yapılandırıcı fiyatları tahminidir; kesin teklif görüşmede yazılı olarak paylaşılır.
- Sayfa içi görseller CSS ve inline SVG ile üretilmiştir; sosyal paylaşım görseli `assets/img/og.png` dosyasıdır.
- Hareket katmanı GSAP + ScrollTrigger + Lenis ile yerel olarak çalışır. İstemci tercihi doğrultusunda animasyonlar işletim sisteminin “hareketi azalt” ayarından bağımsız çalışır; otomatik dönen hero ve faydalar şeridinde duraklatma düğmesi bulunur.
- Tasarım yönünde ortamda kurulu **frontend-design**, **design-taste-frontend (taste-skill)**, **ui-ux-pro-max** ve **GSAP** rehberlerindeki ilkeler kullanıldı; ayrıca **sub-agent-orchestrator** yeteneği kuruldu.
