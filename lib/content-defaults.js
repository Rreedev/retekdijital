export const CONTENT_TEXTS = {
  heroLine1: "Retek Dijital",
  heroLine2: "kurumsal web sitesi",
  heroLine3: "tasarımları.",
  heroLead:
    "Retek Dijital, firmanızı tanır, güçlü yönlerini öne çıkarır ve sizi en iyi temsil eden web sitesini tasarlar.",
  packagesLead:
    "Her pakette ultra hızlı hosting, SSL ve logo tasarımı dahil. Alan adı paketlere dahil değildir; yıllık ayrıca hesaplanır.",
  refsHeading: "Birlikte çalıştığımız markalar.",
  refsLead:
    "Sadece site teslim etmiyoruz; markanın dijital vitrinini birlikte kuruyoruz. Dört referans, dört farklı ihtiyaç.",
  analysisHeading: "Siteniz SEO ve GEO’da kaç puan alıyor?",
  analysisLead:
    "Alan adınızı yazın; temel SEO ve yapay zekâ aramalarına hazırlık altyapınızı ücretsiz analiz edelim.",
  contactHeading: "Bize ulaşın."
};

export const CONTENT_REFS = [
  {
    title: "rree",
    tag: "Kişisel marka / müzik",
    description: "Sanatçı kimliği, müzik yayını ve etkinlik vitrini.",
    url: "https://rree.site/",
    image: "assets/img/refs/rree.jpg"
  },
  {
    title: "Şen Parke",
    tag: "Kurumsal / yapı",
    description: "Laminat parke, ahşap parke ve mutfak dolabı showroomu.",
    url: "https://senparke.com.tr/",
    image: "assets/img/refs/senparke.jpg?v=2"
  },
  {
    title: "Matek Grup",
    tag: "Kurumsal / yaşam alanı",
    description: "Biyoklimatik pergola ve yaşam alanı çözümleri.",
    url: "https://www.matekgrup.com/tr/index.html",
    image: "assets/img/refs/matek.jpg"
  },
  {
    title: "Taha Şen Yapı",
    tag: "Kurumsal / inşaat",
    description: "Kentsel dönüşüm, kat karşılığı ve inşaat hizmetleri.",
    url: "https://senparke.com.tr/tahasenyapi/",
    image: "assets/img/refs/tahasenyapi.jpg"
  }
];

export const CONTENT_DEFAULT = {
  texts: { ...CONTENT_TEXTS },
  refs: CONTENT_REFS.map((ref) => ({ ...ref })),
  updatedAt: null
};
