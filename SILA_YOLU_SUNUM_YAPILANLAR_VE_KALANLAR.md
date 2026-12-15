# 🚗 SILA YOLU — Mimari Dönüşüm, Güvenlik Sertleştirmesi ve Yol Haritası Sunumu

**Proje:** Sıla Yolu — Trans-Avrupa Otoyol Koridoru Mekânsal Bilgi Sistemi  
**Hazırlayan:** Elnur Aliyev (AYBÜ Yazılım Mühendisliği — SENG401)  
**Tarih:** Aralık 2026  
**Canlı Sistem:** Frontend `http://localhost:5173` | Backend API `http://localhost:4000/api/v1`

---

## SLAYT 1 — Yönetici Özeti: Nereden Nereye Geldik?

İlk prototip üzerinde koşulan **12 katmanlı Master QA & Siber Güvenlik Denetimi** sonucunda tespit edilen kritik güvenlik açıkları, veritabanı darboğazları ve mobil tasarım çöküşleri uçtan uca yeniden inşa edilmiştir.

| Kriter / Metrik | İlk Durum (Denetim Öncesi) | Son Durum (Dönüşüm Sonrası) | Kazanım |
| :--- | :--- | :--- | :--- |
| **Kritik Güvenlik Açıkları** | Anonim `ADMIN` kaydı + Harita Stored XSS | `HTTP 403` Rol Engeli + Saf DOM `textContent` | **%100 Kapatıldı** |
| **Gitleaks & Ağ Güvenliği** | 3 parola sızıntısı, `0.0.0.0` şifresiz Redis | `0` sızıntı, `127.0.0.1` izolasyonu + Redis Auth | **Tam İzolasyon** |
| **GDPR / KVKK Silme** | Zombi JWT (7 gün aktif) + Boş `audit_logs` (`0` satır) | Anında Redis JWT İptali (`401`) + Yorum/Log Anonimleştirme | **Tam GDPR Madde 17** |
| **k6 Yük Testi (`25 VU`)** | `p95 = 68.47 ms`, **`p99 = 3.31 s` (FAIL)** | **`avg = 6.65 ms`**, **`p95 = 8.79 ms`**, `%0` Hata | **~375x `p99` İyileşmesi** |
| **PostGIS Soğuk Sorgu & PK** | `219.6 ms` (>200ms sınır aşımı) + `Seq Scan` | **`43.4 ms`** (`route_segments`) + **`0.02 ms` PK Index Scan** | **5x – 346x Hızlanma** |
| **Gerçek Mobil Ekran (`360–390px`)** | Harita `0px–6px` (yok oluyor) + Sahte telefon çerçevesi | Tam Ekran Harita + 3 Sekmeli Mobil Alt Bar | **Gerçek Mobil UX** |
| **Dokunma Ergonomisi (`>=44px`)** | `%15.6` Başarı (`27/32` buton çok küçük) | **`%100` Başarı (`15/15` kontrol `>= 44x44px`)** | **Araç İçi Uyum** |
| **Çoklu Dil & Sunum Modu** | Sadece Türkçe + Ekranda ham `FR-xx` kodları | **`TR / DE / EN`** Anlık Dil + İsteğe Bağlı **`Jüri Modu`** | **Vizyon Uyumu** |

---

## SLAYT 2 — Yapılanlar #1: Siber Güvenlik & Altyapı Sertleştirmesi

1. **Yetki Yükseltme (Privilege Escalation) Kapatıldı (`SEC-01`):**
   - `POST /api/v1/auth/register` üzerinden dışarıdan `ADMIN`, `FIELD_AGENT` veya `PARTNER` rolü gönderilmesi `HTTP 403 FORBIDDEN_ROLE_ASSIGNMENT` ile engellendi ve güvenlik ihlali olarak `audit_logs` tablosuna kaydedildi.
   - Kayıt arayüzündeki rol seçimi kaldırıldı; paralel kayıt yarış durumları (`23505` PostgreSQL hatası) temiz `409 Conflict` yanıtına bağlandı.
2. **Harita Stored XSS Zinciri Kırıldı (`SEC-02`):**
   - `MapCockpit.tsx` içinde tesis ve sınır adlarının ham HTML string (`innerHTML`) olarak basılması kaldırıldı; tüm Leaflet ipuçları güvenli DOM düğümleri (`document.createElement` + `textContent`) ve sunucu tarafı Zod regex filtreleriyle korundu.
3. **GDPR "Unutulma Hakkı" ve Zombi Oturum Koruması (`SEC-03`):**
   - JWT token'larına benzersiz `jti` eklendi; çıkış (`POST /auth/logout`) ve hesap silme (`DELETE /auth/me`) anında token Redis kara listesine (`jwt:revoked:<jti>`) alınıyor ve `authenticate` katmanında kullanıcının veritabanında aktif olduğu doğrulanıyor.
   - Hesap silindiğinde kullanıcının herkese açık yorumlarındaki `author_name` alanı `'Anonim Yolcu (GDPR)'` olarak temizleniyor ve `audit_logs` kayıtları `deleted_user_<sha256>` ile anonimleştiriliyor.
4. **Redis Rate Limiter, Sıkı CORS ve Yetkili Kupon Doğrulama (`SEC-04..07`):**
   - Kimlik doğrulama, sınır telemetrisi ve yazma uçlarına Redis tabanlı hız sınırlayıcı (`HTTP 429 TOO_MANY_REQUESTS` + `Retry-After`) eklendi.
   - Keyfi origin yansıtan CORS kaldırılıp izinli origin beyaz listesine geçildi (`Nuclei` taraması: `:4000` üzerinde **`0` bulgu**).
   - `POST /api/v1/vouchers/redeem` ucu anonim erişime kapatılarak yalnızca `PARTNER`, `FIELD_AGENT` ve `ADMIN` rollerine açıldı.
   - Docker `postgis` (`5433`) ve `redis` (`6379`) portları `127.0.0.1` yerel arayüzüne kilitlendi, Redis parola koruması (`requirepass`) aktifleştirildi, `.gitignore` ve `.gitleaks.toml` eklendi (`Gitleaks`: **`0` sızıntı**).

---

## SLAYT 3 — Yapılanlar #2: PostGIS Mekânsal Motor & k6 Performansı

1. **Önbellek-Öncesi Veritabanı Darboğazı ve Cache Stampede Çözümü:**
   - Eskiden her koridor sorgusunda Redis'e bakmadan önce `SELECT id FROM routes...` çalıştırıldığı için eşzamanlı yükte bağlantı havuzu tıkanıyordu (`p99 = 3.31 s`).
   - Aktif rota kimliği L1 bellek + Redis önbelleğine alındı ve **Single-Flight Promise Deduplication** eklendi; aynı anda gelen 100 özdeş istek tek bir PostGIS sorgusunu paylaşıyor (`k6` sonucu: `avg = 6.65 ms`, `p95 = 8.79 ms`, `339 istek/sn`).
2. **Gerçek Koridor Segmentasyonu (`route_segments`) ve Saf UUID İndeksleri:**
   - Atıl duran 5 parçalı `route_segments` tablosu `findAlongRoute` sorgusuna bağlanarak `ST_DWithin` maliyeti `219.6 ms`'den **`43.4 ms`'ye** çekildi.
   - İndeksleri bozan tüm `id::text = $1` dönüşümleri kaldırılıp `id = $1::uuid` yapısına geçildi (`Seq Scan` tamamen bitti, `0.02 ms` Primary Key Index Scan doğrulandı).
3. **Canlı PostGIS Konsolosluk Mesafesi ve Sınır Anomali Motoru:**
   - Sabit dizi olan konsolosluklar PostGIS `consulates` tablosuna taşındı ve kullanıcı konumuna göre gerçek `ST_Distance` mesafesiyle yakından uzağa sıralandı.
   - Sınır bekleme süresi `< 15 dk` olduğunda devre dışı kalan anomali karantinası taban eşik (`effectiveBaseline = Math.max(current, 15)`) ile kapatıldı; mükerrer Belgrad Büyükelçiliği çekici kaydı temizlendi.

---

## SLAYT 4 — Yapılanlar #3: Mobil UI, Araç İçi Ergonomi & Vizyon Uyumu

1. **Gerçek Mobil Uygulama Mimarisi (`360x800` Android & `390x844` iPhone):**
   - Gerçek telefon ekranının içine sahte iPhone çerçevesi çizen eski görünüm kaldırıldı.
   - `< 1024px` ekranlarda **%100 tam genişlikli harita**, üstte yüzen tek dokunuşlu filtreler (`Yakınımdakiler`, `🥩 Helal`, `🕌 Mescit`, `10 km`) ve altta `>= 48px` yüksekliğinde **3 sekmeli mobil navigasyon (`Harita | Duraklar & Filtre | Sınırlar`)** kuruldu.
2. **Filigransız Koyu Harita ve Ayrıştırılmış İkonlar:**
   - Renkleri bozan CSS-invert OSM ve API anahtarı filigranı basan katmanlar yerine filigransız **Esri World Dark Gray Canvas + Reference** katmanı entegre edildi.
   - Sırbistan ve Kapıkule çevresinde üst üste binen tesis/kapı pinleri otomatik koordinat ayrıştırma algoritmasıyla açıldı; Münih ve Kapıkule uçlarının lejant/bar altında kalması önlendi.
3. **Zengin Mekan Kartları & Sorunsuz Video Rehber (`PlaceDetailModal`):**
   - Mekanlara gerçek kapak fotoğrafları, `#1, #2, #3...` koridor sıra numaraları, doğrudan **WhatsApp** (`wa.me`) ve **Telefonla Ara** butonları eklendi.
   - Chromium'da modal köşesini delip siyah kutu oluşturan otomatik `<iframe>` yerine **Click-to-Play YouTube Kapak Önizlemesi** yapıldı.
4. **Gurbetçi Dili, `TR / DE / EN` Dil Seçimi ve `Jüri Modu` Anahtarı:**
   - Varsayılan arayüz sadeleştirildi; üst bardaki **`Jüri Modu`** açıldığında akademik `FR/NFR` gereksinim kodları ve canlı PostGIS/Redis telemetri şeridi gösteriliyor.
   - Sınır kapısı istikamet yönleri (`Avrupa ➔ Türkiye` = `OUTBOUND_TURKEY`, `Türkiye ➔ Avrupa` = `INBOUND_EUROPE`) tüm bileşenlerde eşitlendi ve gerçek **Cihaz GPS** seçeneği eklendi.

---

## SLAYT 5 — Ne Kaldı? (Eksikler ve Sonraki Adımlar Yol Haritası)

Sistem şu an yerel sunucuda uçtan uca çalışır, güvenli ve jüri demosuna hazır durumdadır. Eksik kalan maddeler **Akademik Teslimat (Kısa Vade)** ve **Faz 2 Gerçek Ürün Lansmanı (Orta Vade)** olarak ikiye ayrılmaktadır:

### A. Akademik Teslimat İçin Kalanlar (14 Aralık SENG401 Paketi — Hemen Yapılabilir)
1. **Tanıtım ve Test Kılavuzu PDF'inin Güncellenmesi (`SILA_YOLU_SISTEM_TANITIM_VE_TEST_KILAVUZU.pdf`):**
   - Mevcut 12 sayfalık PDF içindeki 6 ekran görüntüsü eski arayüze aittir. Yeni harita, yeni mobil sekmeler, `TR/DE/EN` başlık barı ve yeni mekan detay modalının ekran görüntüleri alınarak PDF yeniden üretilmelidir.
2. **14 Aralık Updated SRS & SDD Doküman Revizyonu:**
   - Yeni eklenen `consulates` tablosu, `POST /auth/logout` (Redis JWT kara listesi), Redis Rate Limiter mimarisi ve güncellenen Mobil UI ekran tasarımları resmi İngilizce SRS & SDD belgelerine işlenmelidir.

### B. Gerçek Prodüksiyon & Faz 2 Mobil Lansman İçin Kalanlar (Ürün Yol Haritası)
1. **Tam Çevrimdışı Harita Karoları (`PWA Service Worker` / `PMTiles` — `FR-18a/b`):**
   - Şu an çevrimdışı modda rota çizgisi, sınır kapıları ve 50 km koridorundaki tüm tesisler (`localStorage` JSON + Haversine mesafe hesabı) internetsiz çalışmaktadır. Ancak harita arka plan karoları (`tiles`) henüz cihaza paket olarak indirilmediği için gerçek internet kesintisinde harita zemini önbellekte olmayan bölgelerde boş kalır; Service Worker karo önbelleği veya indirilebilir ülke harita paketi eklenmelidir.
2. **Alternatif Güzergâhlar ve Dinamik Başlangıç/Bitiş Seçimi (`FR-01`):**
   - Veritabanında şu an tek ana koridor (*Münih ➔ Sırbistan ➔ Bulgaristan ➔ Kapıkule*, `1.920 km`) aktiftir. Vizyon dokümanındaki *Romanya–Bulgaristan* ve *Kuzey Makedonya–Yunanistan (İpsala)* alternatif rotaları ile kullanıcının kendi şehrinden dinamik OSRM rotası hesaplatması henüz eklenmemiştir.
3. **Gerçek Fotoğraf Yükleme (`S3 / Cloudflare R2`) ve Kamera ile QR Okutma:**
   - Saha ekibi formunda işletme fotoğrafı şu an URL olarak girilmektedir; doğrudan telefon kamerasından fotoğraf yükleme (`multipart/form-data` + bulut depolama) eklenmelidir.
   - İşletme kasasında QR doğrulama şu an tek tıkla POS simülasyonu olarak çalışmaktadır; esnaf için telefon kamerasıyla QR okuyan (`BarcodeDetector` / `html5-qrcode`) bağımsız bir kasa ekranı yapılmalıdır.
4. **Prodüksiyon Konteynerizasyon (`Dockerfile` + `Nginx`), Gerçek TOTP MFA ve Saha Verisi:**
   - `docker-compose.yml` içinde şu an yalnızca PostGIS ve Redis vardır; Backend ve Frontend için prodüksiyon `Dockerfile` + `Nginx` reverse-proxy yazılması, veritabanında alanı hazır olan `mfa_secret` için gerçek `2FA/TOTP` akışının bağlanması ve 8 demo tesisi yerine gerçek koridor işletme verilerinin girilmesi gerekmektedir.
