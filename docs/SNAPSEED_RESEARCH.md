# Snapseed 2.22 araştırması → Instax LiPlay Next

> **Provenans kuralı:** Bu projede `VERIFIED_FROM_APK` ile `ESTIMATED_CLEAN_ROOM` asla aynı iddia değildir. Google/Nik kaynak kodları, preset ikilileri ve PNG LUT dosyaları depoya kopyalanmamıştır.

## Referans APK

- Paket: `com.niksoftware.snapseed`
- Sürüm: `2.22.0.633363672`
- Yerel araştırmada belirtilen SHA-256: `1957f2b4ff164f740f65793f45bc9cd83592f2027c8a27238fa7f7d42d87e256`
- Doğrudan APK araştırması: `classes.dex`, `classes2.dex`, `lib/arm64-v8a/libsnapseed_native.so`, `assets/presets/` ve 14 adet 256×16 Noir LUT PNG varlığı raporlandı.
- Toplam 11 `.preset` dosyası. Protobuf wire-format benzeri alanlar ve gömülü float32 değerleri görüldü, **ancak alanların parametre adları ve preset UUID'lerinin Look adlarına eşlemesi doğrulanmadı**.
- Bu nedenle hiçbir sayısal katsayı `Snapseed'in orijinal ayarı` olarak sunulmaz.

### APK preset envanteri (doğrulanmış ikili varlık bilgisi, **isim eşleşmesi yok**)

| UUID | Bayt |
| --- | ---: |
| `62d11316-5023-11e7-b114-b2f933d5fe66` | 116 |
| `fd465578-769d-11e7-b5a5-be2e44b06b34` | 54 |
| `657dae50-5021-11e7-b114-b2f933d5fe66` | 140 |
| `657db0e4-5021-11e7-b114-b2f933d5fe66` | 144 |
| `657db224-5021-11e7-b114-b2f933d5fe66` | 152 |
| `657db31e-5021-11e7-b114-b2f933d5fe66` | 140 |
| `657db40e-5021-11e7-b114-b2f933d5fe66` | 159 |
| `657db828-5021-11e7-b114-b2f933d5fe66` | 197 |
| `657db94a-5021-11e7-b114-b2f933d5fe66` | 119 |
| `657dba3a-5021-11e7-b114-b2f933d5fe66` | 1265 |
| `fd465190-769d-11e7-b5a5-be2e44b06b34` | 96 |

**Eşleşmemiş olsalar da 11 Look adı bağımsız kaynaklarla teyit edilmiştir:** Portrait, Smooth, Pop, Accentuate, Faded Glow, Morning, Bright, Fine Art, Push, Structure, Silhouette.

## Uygulanmış sürüm: temiz-oda filtre motoru

Kaynak: `src/imageEngine.ts`. Tüm tarifler `ESTIMATED_CLEAN_ROOM` niteliğindedir. Kodda her Look'un parametreleri ve işlem mantığı açıkça görülebilir; **hiçbiri Snapseed APK'sından çıkarılmış, isimlendirilmiş orijinal reçete olarak sunulmaz.**

| Arayüz | Look ID | Yöntem |
| --- | --- | --- |
| Smart Print | portrait | Adaptif parlak alan sıkıştırma, cilt tonuna daha hafif lokal kontrast |
| Smart Print | rich | Snapseed Accentuate referanslı deneysel vibrance ve lokal kontrast |
| Diğer filtreler | smooth | Düşük mikro-kontrast ve yumuşak tonlar |
| Diğer filtreler | pop | Vibrance ve lokal kontrast |
| Diğer filtreler | fadedGlow | Siyah seviye kaldırma ve ton sıkıştırma |
| Diğer filtreler | morning | Sıcak tonlama |
| Diğer filtreler | bright | Pozlama ve parlak alan dengeleme |
| Diğer filtreler | fineArt | Yumuşak siyah-beyaz |
| Diğer filtreler | push | Yüksek kontrast siyah-beyaz |
| Diğer filtreler | structure | Yerel detay artırılmış siyah-beyaz |
| Diğer filtreler | silhouette | Gölge ve orta tonları koyulaştırılmış siyah-beyaz |

11 Look, birbirinden bağımsız tanımlarla çalışır. 0–100 arası filtre yoğunluğu, orijinal işlenmiş renkler arasında **linear-light blend** kullanır. Filtre zinciri silinip yeniden işlenebilir; Undo piksel geçmişi değil edit-state geçmişi tutar. RGB görüntü kanalları [0,255] aralığına sıkıştırılır; alpha aynen korunur.

Öneri motoru histogram, clipping, RMS kontrast ve üst görüntü bölgesindeki parlak alanlardan yararlanır. Üst bölgenin parlak olması **gökyüzü algılaması değildir**. Ayrıca gerçek yüz segmentasyonu, derinlik analizi, renk hedefli yerel maske ve cihaz/film LUT kalibrasyonu henüz yoktur.

### Platform durumu

- **Web / Electron'daki web sayfası:** Canvas tabanlı önizleme ve PNG export için filtre zinciri uygulanır.
- **Android React Native:** `src/imageRender.android.ts` eklendi. Expo ImageManipulator kaynak fotoğrafı merkezden 600×800'e keser, Expo FileSystem + `upng-js` PNG piksellerini `src/imageEngine.ts` üzerinden işleyip yeniden kaydeder. Android önizleme ve PNG paylaşımı böylece **kod düzeyinde** işlenmiş görüntüyü kullanır. Bu hat gerçek Android cihazda henüz test edilmedi; JS thread üzerindeki ağır RGBA işlemleri performans ve bellek riski taşır. Daha hızlı Skia/JSI backend ikinci aşamadır.
- **LiPlay baskı:** 600×800 sadece uygulama çalışma tuvalidir. HCI kaydıyla gerçek baskı protokolü henüz doğrulanmadı; yazdırma paketleri kapalıdır.
- **Fiziksel renk:** ColorChecker ve tam gelişmiş Instax film baskıları üzerinde ΔE testleri henüz yapılmadı. Filtrelerin filmde daha canlı sonuç verme garantisi yoktur.

### Doğrulama

`npm run typecheck` ve `npm run test:engine` komutları GitHub Actions iş akışında bulunur. Testler 11 Look envanteri, alpha korunması, 0/100 yoğunluk uçları, determinizm, Undo modeline uygun state rendering, analiz ve siyah-beyaz dönüşümlerini kapsar.

Bu testler gerçek Snapseed ile piksel düzeyinde eşdeğerliği **test etmez**. Bunun için aynı görüntülerin Snapseed 2.22'de 11 Look ile dışa aktarılması, hizalanması ve karşılaştırmalı color-distance / SSIM ölçümleri gerekir.

## Kaynaklar

- Google Snapseed Tune Image: https://support.google.com/snapseed/answer/6157802
- Google Snapseed Details / Structure: https://support.google.com/snapseed/answer/6157856?hl=en
- Google Snapseed Automatic: https://support.google.com/snapseed/answer/3110878?hl=en
- Snapseed Looks kataloğu: https://photogpedia.com/how-to-use-snapseed-editing-photos-made-easy/
- Proje: https://github.com/OzkanBirak/instax-LiPlay-next

## Sonraki teknik doğrulama

1. DEX / native köprü üzerinde `nativeActivatePreset` çağrısına gönderilen UUID'leri 11 Look adıyla ilişkilendir.
2. Protobuf extension numaralarını parametre adlarıyla statik/dinamik testlerle eşleştir; yalnızca o zaman orijinal sayıları isimlendir.
3. Android Expo bitmap hattını cihaz üzerinde çalıştır; EXIF orientation, dosya izinleri, PNG codec, performans ve paylaşımı test et.
4. Web–Android golden-image farklarını karşılaştır; görsel bozulma ve renk gamutunu ölç.
5. Fiziksel LiPlay baskılarında film profilini kalibre et.
