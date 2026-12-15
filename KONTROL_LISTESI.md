# SILA YOLU PROJESİ – TEKNİK KONTROL VE KABUL LİSTESİ (KONTROL_LISTESI)
> **Kullanım Kuralı:** Yeni bir iş paketine başlamadan önce ve bitirildiğinde bu dosya okunacak, her bir kabul kriteri canlı ortamda test edilerek `[x]` olarak işaretlenecektir.

---

## 🛑 KATI TEKNİK PRENSİPLER (ASLA İHLAL EDİLEMEZ)
1. **Sahte Veri Yasağı:** Kod içine statik `const mockData = [...]` gömülmeyecektir. Rota çizgisi de dahil her şey Docker üzerindeki canlı veritabanından çekilecektir.
2. **Strict PostGIS GEOGRAPHY Standardı:** Hem `places.coordinates` hem de `routes.geom` kolonları `GEOGRAPHY(..., 4326)` olmak zorundadır. Asla tip dönüşümü (`::geography`) ile indeksi bozan sorgu yazılmayacaktır.
3. **Spatial İndeks Kanıtı:** `EXPLAIN ANALYZE` çıktısında spatial sorguların Seq Scan değil, `Bitmap Index Scan on idx_places_coordinates_gist` yaptığı terminal çıktısıyla kanıtlanacaktır.
4. **GeoJSON RFC 7946 Standartı:** Coğrafi çıktılar strict GeoJSON `FeatureCollection` formatında serialize edilecektir.

---

## 📋 FAZ BAZLI KONTROL LİSTESİ

### FAZ 1: Veritabanı ve Altyapı
- [x] **Konteyner Durumu:** PostGIS 16-3.4 ve Redis 7 servisleri `Up` ve `healthy` mi?
- [x] **Uzantı Kontrolü:** `SELECT PostGIS_Version();` en az 3.4 sürümünü veriyor mu?
- [x] **Tablo 4.1 Bütünlüğü:** 8 ana tablo (`users`, `places`, `routes`, `reviews`, `border_gates`, `border_reports`, `discount_vouchers`, `audit_logs`) ve `route_segments` tablosu eksiksiz kuruldu mu?
- [x] **Spatial İndeks:** `idx_places_coordinates_gist` ve `idx_routes_geom_gist` tanımlı mı?
- [x] **Gerçek Koridor Verisi:** 8 sınır kapısı ve Münih-Kapıkule gerçek OSRM geometrisi veritabanında mevcut mu?

### FAZ 2: API ve Koridor Motoru
- [x] **Tip Güvenliği:** TypeScript derlemesi sıfır hata (`npm run build`) ile tamamlanıyor mu?
- [x] **Koridor Filtreleme (FR-02b):** 5 km tampon aramasında rotadan 15 km uzaktaki mekanın elendiği test edildi mi?
- [x] **Radyal Arama (FR-02c):** Kullanıcı noktası etrafında mesafeye göre sıralı GeoJSON listesi dönüyor mu?
- [x] **Kültürel Filtreleme:** `is_halal_certified = true` ve abdesthane filtreleri JSONB üzerinden doğru sonuç veriyor mu?
- [x] **Geofence Bildirimi (FR-23):** Kapıkule'ye 8 km mesafeden atılan sınır bekleme bildirimi `400 Geofence Violation` ile reddediliyor, 5 km içindekiler kabul ediliyor mu?
- [x] **HMAC Kupon (FR-25, 26):** Süresi geçmiş veya değiştirilmiş kuponlar reddediliyor mu? Tek kullanımlık doğrulama (`is_redeemed = true`) çalışıyor mu?
- [x] **GDPR Uyumu (NFR-11):** Hesap silindiğinde audit logundaki kayıt silinmeyip `deleted_user_<hash>` olarak anonimleştiriliyor mu?

### FAZ 3: Saha Ekibi ve Video Moderasyonu
- [x] **Saha Kaydı (FR-28):** Field Agent GPS koordinatı ve fotoğraf ile tesis oluşturabiliyor mu?
- [x] **Video URL Doğrulama (FR-14):** YouTube, Shorts ve youtu.be linklerinden regex ile video ID başarıyla çıkarılıyor mu?
- [x] **Moderasyon Akışı (FR-15):** Yeni videolar `PENDING_REVIEW` durumunda bekletilip admin onayından sonra `ACTIVE` oluyor mu?

### FAZ 4: Harita, Arayüz ve Çevrimdışı Mod
- [x] **Harita Render:** CartoDB Dark Matter / OSM harita ve Münih-Kapıkule 1920 km rota çizgisi sorunsuz çiziliyor mu?
- [x] **Dinamik Tampon:** Koridor mesafesi (2-20 km) değiştiğinde Turf.js tampon alanı ve filtrelenen POI pinleri dinamik güncelleniyor mu?
- [x] **Navigasyon Fırlatma (FR-07):** Pindeki "Yol Tarifi" butonu Google Maps / Apple Maps / Waze uygulamasını açıyor mu?
- [x] **Çevrimdışı Mod (FR-18, 19):** İnternet kesildiğinde yerel önbellekten okuma yapılıp Denklem (7.1) Haversine ile yerel mesafe hesaplanıyor mu?
- [x] **Paket Boyutu (NFR-03):** Tek bir ülke çevrimdışı paketi $\le 15\text{ MB}$ (11.4 MB) altında mı?

### FAZ 5: Yük Testleri ve Kalite
- [x] **k6 Latency (NFR-01):** 100 eşzamanlı sanal kullanıcı (VU) altında 17.118 istekte p95 = 7.04 ms ($\le 200\text{ ms}$ sınırının 28 kat altında).
- [x] **Dayanıklılık:** Yük altında HTTP hata oranı %0.00 (0 / 17.118 istek).
- [x] **Doğrulama Bütünlüğü:** Tüm k6 assertion testleri (GeoJSON doğrulaması, 8 kapı, rota LineString) %100.00 başarılı (34.236 / 34.236).
