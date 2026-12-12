# Instax LiPlay Next

React Native + Expo uygulaması: Android'de yerel, Windows ve Linux'ta React Native Web tabanlı masaüstü arayüzü.

## Çalıştırma

```bash
npm install
npm run android
npm run web
npm run desktop
```

`npm run desktop` Expo web geliştirme sunucusunu açar ve Electron penceresinde gösterir. Masaüstünde gerçek Bluetooth Classic iletişimi henüz uygulanmadı.

## Akıllı filtre stüdyosu

Snapseed 2.22'nin 11 klasik Look adından esinlenen **bağımsız deneysel** bir filtre motoru eklendi. Editörde Portrait ve Instax Rich Mode (Accentuate referanslı) akıllı öneriler altında, diğer dokuz görünüm ise **Diğer filtreler** bölümünde bulunuyor. Web/Electron'da Canvas ile, Android'de Expo ImageManipulator + FileSystem + UPNG tabanlı aynı TypeScript filtre motoruyla histogram analizi, yoğunluk %0–100, orijinal önizleme, geri alma ve PNG dışa aktarma kodlanmıştır. Portrait + Rich birlikteliğinde ton ve detay bozulması uyarısı gösterilir.

**Sınırlar:** Snapseed'in özgün sayısal preset parametreleri henüz filtre isimlerine güvenle eşleştirilmedi; filtre denklemleri orijinal Google/Nik kodu değil temiz-oda tahminidir. Android bitmap hattı kaynak koda eklendi ancak Android cihazda çalışması, performansı ve codec/EXIF uyumluluğu henüz doğrulanmadı; fiziksel Instax renk doğrulaması da yapılmadı. Teknik bulgular: [docs/SNAPSEED_RESEARCH.md](docs/SNAPSEED_RESEARCH.md).

```bash
npm run test:engine
npm run typecheck
```

## İlk sürümün kapsamı

- Görsellerdeki siyah/beyaz, neon sarısı, yuvarlatılmış özel tasarım sistemi
- 600 × 800 piksel hedefli baskı kompozisyonu
- Galeri ve Android sistem Dosyalar seçicisi (uyumlu sticker dosyaları dahil)
- Metin, renklendirme, çerçeve şekli, çıkartma boyutu ve konumu içeren editör
- Çoklu kayıtlı kamera profili, Android'de eşleştirilmiş Bluetooth cihazlarının listelenmesi, kullanıcı eylemiyle RFCOMM bağlantısı
- Üç kısayol için uygulama içi çerçeve/filtre eşlemeleri
- Web'de PNG dışa aktarma, Android'de görüntü paylaşımı
- Bilinmeyen kamera baskı ve kısayol paketleri **bilerek gönderilmez**

## İnceleme sonuçları

Yüklenen orijinal `com.fujifilm.instaxminiLiPlay` 5.9.0 (70) APK'sında `com/fujifilm/bluetooth/BtcConnectionService`, `BluetoothSocket`, `createRfcommSocketToServiceRecord`, `createInsecureRfcommSocketToServiceRecord` ve standart SPP UUID `00001101-0000-1000-8000-00805F9B34FB` bulundu. Üç DEX dosyası, ayrıca `InstaxBo19Service` ve üç özel çerçeve baskı sayacı içeriyor. Bu bulgular RFCOMM kullanımını destekliyor ancak seri protokolün komutlarını doğrulamıyor.

Fujifilm resmi FAQ: aynı kameraya eşzamanlı **bir** telefon bağlanabilir; başka telefon için önce eşleştirmenin silinmesi istenir. https://www.instax.com/mini_liplay/en/support/faq/

600 × 800, burada düzenleme tuvalinin ölçüsüdür. Kamera protokolünün beklediği son baskı formatının bundan ibaret olduğu doğrulanmadı.

Detaylı durum ve araştırma adımları: [docs/PROTOCOL.md](docs/PROTOCOL.md).

## Sticker desteği hakkında

Samsung, WhatsApp ve Telegram stickerlarının özel saklama alanlarına erişim iddia edilmez. Kullanıcının paylaştığı/dışa aktardığı PNG ve WebP dosyaları Android Documents seçicisinden alınabilir. Uygulamalardan doğrudan `ACTION_SEND` alma için ek native intent entegrasyonu gereklidir.

Bu proje Fujifilm ile bağlantılı veya onun tarafından onaylanmış değildir.