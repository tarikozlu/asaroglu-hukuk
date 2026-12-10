# opencodeHUKUK1 — Can & Asaroğlu Hukuk

Tek sayfalık kurumsal hukuk bürosu sitesi. Saf HTML + CSS + JS, derleme yok.
Referans: **asaroglucan.av.tr** (yapı, bölüm sırası ve ton ona göre kuruldu).

## Açma

```bash
open Baslat.command     # ya da çift tıkla
```

Elle: `python3 -m http.server 4198 --directory .` → http://127.0.0.1:4198/

> 3B heykel için yerel sunucu şart. `file://` ile açarsan heykel yüklenmez,
> sayfanın geri kalanı normal çalışır.

## Sayfa akışı (referans sitedeki sıra)

Hero → Adalet terazisinde hassas denge → Faaliyet alanları (aranabilir) →
Referanslar → İki şehir / tek dosya → S.S.S. → İletişim formu → Footer

## Tasarım

- **Tipografi:** Instrument Serif (başlıklar) + Inter Tight (gövde). Referansın
  serif başlık + sade gövde ikilisini izler.
- **Palet:** kâğıt `#f6f5f2`, mürekkep `#14181b`, pirinç `#7c5a1e`, koyu bölüm `#101416`.
- **Koyu tema:** başlıktaki güneş/ay düğmesiyle açılır, `localStorage`'da hatırlanır;
  ilk açılışta sistem tercihine uyar. 3B heykel koyu temada açık mermer + pirinç
  malzemeye geçer (ortam haritası ve ışıklar da güncellenir).
- **Kamera lensi:** 3B katmanın bulanıklığı sabit değil, mesafeye bağlı.
  Konu yaklaştıkça (terazi, yüz, kılıç durakları) netleşir; tam figürde yumuşak
  bokeh'e döner. Ayrıca imleç üzerine gelince ve sürüklerken ekstra netleşir,
  bırakınca tekrar odak mesafesine döner. Eğri `assets/js/themis.js` → `LENS`.
- **Görsel:** sayfada fotoğraf yok. Tek görsel öğe **Themis 3B heykeli**.
  Referanslar bölümünde yalnızca kurum işaretleri (hover/focus ile) görünür.
- **Themis, bölüm bölüm gezer:** kaydırdıkça kamera duraklar arasında yumuşakça
  ilerler —
  `hero` tam figür → `terazi` terazi kefeleri → `bas` yüz / göz bandı →
  `kilic` kılıç → `end` tam figür (geri çekilmiş).
  Duraklar HTML'de `data-cam` ile bölümlere bağlıdır (`assets/js/themis.js` → `ANCHOR`).
- **Etkileşim:** sürükle → döndür · teraziye dokun → yalnız terazi salınır ·
  fare → paralaks + netleşme · ok tuşları döndürür, boşluk teraziyi salar.
  `prefers-reduced-motion` desteklenir.
- **Mobil:** 3B sahne hero'nun alt panelinde çalışır — dokunup sürükleyerek
  döndürülür, terazisine dokunulur; dokunma anında netleşir. Üstte hamburger
  menü (Büro / Hizmetler / Referanslar / S.S.S. / Adres) açılır.

## Bölümler

| Bölüm | İçerik |
|---|---|
| Hero | Başlık, kısa tanıtım, iki eylem, üç künye; sağda Themis |
| Büro | "Adalet terazisinde hassas denge" + 3 ilke |
| Hizmetler | 15 alan, Türkçe-duyarlı canlı arama (ı/ş/ğ/ü/ö/ç eşlenir) |
| Referanslar | 5 kurum; ismin üzerine gelince işaret soldan sağa ağır bir reveal ile açılır |
| Hakkımızda | İki ofis adresi + telefon/e-posta |
| S.S.S. | 6 açık soru-cevap |
| İletişim | Doğrulanan form → hazır `mailto:` |
| Adres & iletişim | Sayfanın en altında: iki ofis adresi + Google Haritalar bağlantıları + telefon/e-posta |
| Footer | Büyük wordmark + alt menü |

## Kamera lensini ayarlamak

`assets/js/themis.js` → `LENS`:

```js
const LENS = {
  focusDist: 1.12,  // bu mesafeden yakın: tamamen net
  gain: 2.60,       // birim mesafe başına bulanıklık artışı
  max: 4.60,        // tepe bulanıklık
  floor: 0.12,      // en net hal
};
```

## 3B sahneyi ayarlamak

`assets/js/themis.js` içindeki `ANCHOR` nesnesi her durağı tanımlar:

```js
bas: { at: [-0.014, 0.925, 0.05], size: 0.36, h: 0.52, x: 0.80 }
//   at   = bakılan dünya noktası (mesh koordinatı)
//   size = bölgenin dünya yüksekliği (görüş mesafesini belirler)
//   h    = bölgenin ekran yüksekliğinin kaçta kaçını doldurduğu
//   x    = ekrandaki yatay konum (0.5 orta, 0.8 sağ)
```

Konumlar mesh'ten ölçüldü: heykel 1.00 birim yüksek, yüz ön yüzeyi
`x≈-0.14, y≈0.95, z≈+0.14`, kılıç gövdesi `x≈+0.19, y≈0.50`.

## Doğrulama

- `lint.mjs`: **0 FAIL** (kalan 1 uyarı: `Instrument Serif` varsayılan font listesinde).
- `inspect.mjs` 1440/768/390: kaynak hatası yok. Aşağıdakiler bilinçli olarak
  `--allow` ile geçildi, gerekçeleri:
  - `few-pictures` / `no-footage`: istemci "gereksiz görselleri kullanma" dedi;
    sayfada fotoğraf/video yok, tek görsel öğe 3B heykel.
  - `empty-screens` / `off-centre`: 3B canvas DOM'da görünmediği için ölçüm
    "boş/ortasız" sanıyor; sağ yarı bilerek heykele ayrıldı (ekran görüntüsünde dolu).
  - `lopsided`: aynı neden.
- 3B: beş durak sayısal olarak doğrulandı — hedef nokta her durakta ekranın
  `x` oranına ve dikey merkeze tam oturuyor (`setViewOffset` ile).
- Açık ve koyu tema 1440 / 390'da tek tek ekran görüntüsüyle kontrol edildi;
  referans logosunun reveal'i gerçek `pointerenter` olayıyla doğrulandı.
- Yatay taşma yok (1440 / 768 / 390); mobilde sahne kapalı, sayfa tipografiyle çalışır.

## Adres haritaları

İki ofisin "Google Haritalar'da aç" bağlantısı adres metninden üretilir
(`https://www.google.com/maps/search/?api=1&query=<adres>`), API anahtarı gerekmez.
Bursa: Konak Mah. Lefkoşe Cad. No:14, Nilüfer.

## Yayın öncesi

1. Form gerçek gönderim yapmıyor; `mailto:` açar. Formspree/PHP bağlanmalı.
2. Kurum logoları büronun kendi sitesinden alındı (TTNET, Türk Telekom, TT Mobil,
   Weavers, Anlayış Medya). Kullanım izni müşteriden teyit edilmeli.
3. KVKK metni ve EN sürüm ayrı sayfa olarak eklenmeli.
