# Retek Dijital — proje sözleşmesi

Bu dosya, `retekdjital.com` üzerinde çalışan herkes için bağlayıcıdır. Yeni bir özellik eklemeden önce buradaki değişmezleri koru; görsel kararlarda "hazır template" değil, Retek'in editoryal dili referans alınır.

## Değişmezler

- Palet: `#CCFF00` vurgu, `#121212` koyu, `#F9F9FB` açık zemin, `#FFFFFF` koyu üstü metin, `#111111` açık üstü metin.
- Tipografi: Syne (display) + Manrope (gövde). Serif veya italic kullanılmaz.
- Domain: **retekdjital.com** (ikinci "i" yok). Apex kanoniktir; `www` 301 ile apex'e gider.
- Paketler: Standart **8.750 ₺**, Gelişmiş **22.000 ₺**, E-ticaret **49.990 ₺**.
- Alan adı paket fiyatına dahil değildir; bunu abartmadan, satır arasında belirt.
- `.com` yıllık satış **860 ₺** (12 USD × kur × 1,40). `.com.tr` ilk yıl **110 ₺**, `.tr` **220 ₺**, `.net` **860 ₺**. UI'da Natro, maliyet veya kampanya kaynağı gösterilmez; yalnızca Retek'in yıllık fiyatı yazılır.
- Referanslar sayfanın sonunda 2×2: rree, Şen Parke, Matek Grup, Taha Şen Yapı. Dördü de korunur.
- Retek wordmark'ı ve "illusion R" filigranı korunur.
- İçerik `/admin` üzerinden Cloudflare KV `RETEK_CONTENT` ile düzenlenir. Şifre ve API anahtarları repoya yazılmaz.

## Tasarım ilkeleri

- Editoryal, sakin ve yüksek kontrastlı bir dil kullan. Kart yağmuru, sonsuz otomatik kayan kart rafı, rastgele istatistik, gereksiz ikon seti ve "AI üretimi" hissi veren simetrik bloklar ekleme.
- Her bölüm aynı "etiket + dev başlık + sağ paragraf" ritmini kullanmak zorunda değil. Bölümler arasında ölçek, hizalama ve yoğunluk farkı yarat.
- Başlıklarda kelime ortası kırılma olmaz. `overflow-wrap: anywhere` / `word-break: break-word` kullanma; en uzun kelime sığacak şekilde `clamp()` ve kolon genişliği ayarla.
- Mobilde yatay taşma olmaz. 320, 360, 390, 768, 1024, 1440 genişliklerinde `scrollWidth === innerWidth` doğrula.
- Safari: `100svh` için `100vh` fallback'i, sticky/pinned bölümlerde boşluk bırakmayan yapı ve `visualViewport` resize davranışı korunur.
- Mevcut Lenis/GSAP altyapısı yeterli. Yeni ağır animasyon kütüphanesi ekleme; `prefers-reduced-motion` tercihine saygı göster.
- Formlar WhatsApp'a gider; yeni bir backend gerekiyorsa bunu ayrıca ve bilinçli olarak tasarla.

## Doğrulama

1. `npm run check`
2. Chrome ve WebKit'te 1440 / 390 ekran görüntüsü al; konsol hatası, yatay taşma ve kesilen başlık kontrol et.
3. Yerelde `/api/content` 404'ü beklenir (Cloudflare Function); diğer 404'ler hata sayılır.
4. Yayın: `npx wrangler pages deploy . --project-name retekdijital-preview --branch main --commit-dirty=true`
5. Yayın sonrası `https://retekdjital.com/` üzerinde yeni içerik ve CSS'i cache-bust sorgusuyla doğrula.
