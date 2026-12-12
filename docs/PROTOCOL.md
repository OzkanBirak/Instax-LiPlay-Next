# LiPlay v5.9.0 (70) — ilk statik APK analizi

## Kanıtlar

Kaynak: kullanıcının yüklediği 111 MB APK. ZIP içindeki `classes.dex`, `classes2.dex`, `classes3.dex` üzerinde ASCII DEX string taraması yapıldı. Bu henüz ayrıntılı decompile veya gerçek Bluetooth trafiği yakalama değildir.

| APK içinde görülen işaret | Çıkarım |
|---|---|
| `Lcom/fujifilm/bluetooth/BtcConnectionService;` | Üreticiye ait klasik Bluetooth bağlantı servis sınıfı |
| `Landroid/bluetooth/BluetoothSocket;` | Classic Bluetooth socket erişimi |
| `createRfcommSocketToServiceRecord` | RFCOMM istemci kurma çağrısı |
| `createInsecureRfcommSocketToServiceRecord` | Güvensiz RFCOMM alternatifinin de bulunması |
| `00001101-0000-1000-8000-00805F9B34FB` | Standart SPP servis UUID sabiti |
| `MY_UUID` | Bağlantı UUID alanı veya sabiti |
| `InstaxBo19Service`, `BtcConnectionService` | Üreticiye ait veri/bağlantı katmanı |
| `CustomFrame1PrintTimes` / `CustomFrame2PrintTimes` / `CustomFrame3PrintTimes` | Üç özel çerçevenin kullanım sayaçları |

**Bilinmeyenler:** Bu UUID'nin her LiPlay donanım revizyonunda kullanılıp kullanılmadığı, paket senkronizasyonu, el sıkışma, oturum kimliği, komut seti, baskı dosya formatı, cihazın kabul ettiği çerçeve depolama yöntemi ve hata kodları.

## Resmi destek belgesi

https://www.instax.com/mini_liplay/en/support/faq/

- LiPlay eşleştirmesinde kamera ekranında görünen doğrulama kodunun onaylanması gerekir.
- Üretici bir kameraya **eşzamanlı yalnızca bir telefonun** bağlanabileceğini bildirir; başka telefona geçişte eşleştirmenin kaldırılmasını ister.
- JPG/PNG özel çerçeve oluşturma ve kısayola atama desteklenir.
- Doğrudan telefondan baskıda kamera çerçevelerinin kullanılamayacağı belirtilir.

## Güvenli doğrulama planı

1. Orijinal uygulamada eşleştirme ve tek fotoğraf baskısı sırasında Android Bluetooth HCI snoop log kaydı al. MAC, kişisel görüntü ve kimlik verilerini paylaşmadan önce temizle.
2. Wireshark ile RFCOMM kanalı, SDP hizmeti ve paket sınırlarını belirle.
3. Salt okunur, zararsız sorgu komutlarını ayır; her paketin checksum/sequence alanlarını karşılaştır.
4. Emülatör veya kayıtlı paketlerden oluşan mock transport üzerinde test oluştur.
5. Gerçek aygıta yalnızca doğrulanmış yazma protokolüyle deneme yap.
6. Kısayol belleği/çerçeve yükleme ve fotoğraf baskısını ayrı komut aileleri olarak doğrula.

**Bu repoda kör komut, firmware değişikliği veya üretici şifrelemesini atlatma uygulanmadı.**

## Tasarım ve entegrasyon

- Editor: 600 × 800 çalışma alanı. Gerçek LiPlay çıktı parametreleri yeniden doğrulanacak.
- Telefon, WhatsApp, Telegram, Samsung: yalnızca izin verilen paylaşımla dışa aktarılan PNG, JPG veya WebP seçilir; diğer uygulamaların özel veritabanları okunmaz.
- Windows/Linux: React Native Web + Electron arayüz. RFCOMM masaüstü yerel köprüsü daha sonra geliştirilecek.
- Çoklu profil: yazılım katmanında birden çok kayıtlı cihaz, tek cihaz için tek aktif oturum; eşzamanlı çok telefon bağlantısı vaat edilmez.
