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

## Hava durumuna göre gökyüzü

Ana sayfadaki gökyüzü, ziyaretçinin şehrindeki hava durumuna göre değişir; kamera her zaman bulutların üstünde kalır.

- **Konum:** tarayıcıdan konum izni istenmez. Site Cloudflare Workers'ta çalıştığı için şehir bilgisi, Cloudflare'in bağlanan IP adresinden çıkardığı `request.cf` alanından gelir. IP adresi okunmaz, kaydedilmez.
- **Hava:** [Open-Meteo](https://open-meteo.com/) (anahtar gerektirmez, veri CC BY 4.0, ticari olmayan kullanım ücretsiz). İsteği Worker atar; koordinat yaklaşık 10 km'ye yuvarlanır ve yanıt 15 dakika önbellekte tutulur.
- **Uç nokta:** `/api/sky` (kod: `worker/index.ts`). Geri kalan her sayfa statik dosyadır, Worker'a uğramaz.
- **Bilinmeyen durumlar:** şehir ya da hava alınamazsa gökyüzü varsayılan haline (parçalı bulutlu akşamüstü) döner ve sayfa bunu yazar.

Hava durumunu beklemeden bir gökyüzünü görmek için adrese `?sky=` ekle: `clear`, `cloudy`, `overcast`, `fog`, `rain`, `snow`, `storm`. Hafif yağmur için `?sky=rain&amount=0.5`. Bu modda sağ altta diğer gökyüzlerine geçiş bağlantıları çıkar.

```bash
npm run worker                    # derler, Worker ile birlikte http://localhost:8787 adresinde sunar
node scripts/sky-shots.mjs        # her gökyüzünün masaüstü ve telefon görüntüsünü docs/weather-sky altına alır
npm run check                     # tip kontrolü (Astro + Worker)
```

`npm run dev` Worker'ı çalıştırmaz; orada `/api/sky` yanıt vermez ve sayfa varsayılan gökyüzünü gösterir. `?sky=` her iki durumda da çalışır. Görüntüler: [`docs/weather-sky/`](docs/weather-sky/).

## Nerede ne var

| Dosya | Ne işe yarıyor |
|---|---|
| `src/pages/index.astro` | Ana sayfa: ad, Blog ve Contact bağlantıları |
| `src/scripts/scene.ts` | Sahne: gökyüzü, bulutlar, topun fiziği (three.js) |
| `src/sky/looks.ts` | Her hava durumu için gökyüzünün ayarları |
| `src/sky/conditions.ts` | Hava kodu → gökyüzü ve etiket eşlemesi |
| `worker/index.ts` | `/api/sky`: şehir ve hava durumu |
| `scripts/sky-shots.mjs` | Tüm gökyüzlerinin ekran görüntüsünü alan araç |
| `src/assets/berkay.png` | Topun üstündeki görsel |
| `src/layouts/Post.astro` | Yazı sayfasının düzeni ve stili |
| `src/pages/blog/` | Yazı listesi ve yazı sayfaları |
| `src/posts.ts` | Yazıların dil sürümlerini eşleştiren yardımcılar |
| `src/consts.ts` | Site adı, LinkedIn ve GitHub adresleri |
| `src/styles/global.css` | Renkler ve yazı tipleri |
| `DESIGN.md`, `PRODUCT.md` | Tasarım kararları ve sitenin ne olduğu |
