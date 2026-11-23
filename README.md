# berkay.cloud

Kişisel site: ana sayfada bulut denizinin üstünde, fareyi takip eden ve zıplatılabilen bir top; `/blog` altında yazılar. [Astro](https://astro.build) ile statik olarak üretiliyor, ana sayfadaki sahne [three.js](https://threejs.org) ile çiziliyor.

## Çalıştırma

```bash
npm install
npm run dev        # geliştirme sunucusu
npm run build      # dist/ klasörüne statik çıktı
npm run preview    # dist/ klasörünü yerelde sun
```

## Yeni yazı eklemek

`src/content/blog/<adres>/index.md` dosyasını oluştur, görselleri aynı klasöre koy ve yazıda `./gorsel.png` diye çağır.

```md
---
title: "Yazının başlığı"
description: "Listede ve bağlantı önizlemesinde görünen bir iki cümle."
pubDate: 2026-11-24
lang: tr        # ya da en
---
```

## Yazının İngilizcesi

Aynı yazının İngilizce sürümü `src/content/blog/en/<adres>/index.md` dosyasına gider ve `lang: en` taşır. Klasör adı Türkçesiyle aynıysa site ikisini eşleştirir: yazının başında dil geçişi çıkar, blog listesinde yazı tek satır görünür. Çeviri zorunlu değil.

## Nerede ne var

| Dosya | Ne işe yarıyor |
|---|---|
| `src/pages/index.astro` | Ana sayfa: ad, Blog ve Contact bağlantıları |
| `src/scripts/scene.ts` | Sahne: gökyüzü, bulutlar, topun fiziği (three.js) |
| `src/assets/berkay.png` | Topun üstündeki görsel |
| `src/layouts/Post.astro` | Yazı sayfasının düzeni ve stili |
| `src/pages/blog/` | Yazı listesi ve yazı sayfaları |
| `src/posts.ts` | Yazıların dil sürümlerini eşleştiren yardımcılar |
| `src/consts.ts` | Site adı, LinkedIn ve GitHub adresleri |
| `src/styles/global.css` | Renkler ve yazı tipleri |
| `DESIGN.md`, `PRODUCT.md` | Tasarım kararları ve sitenin ne olduğu |
