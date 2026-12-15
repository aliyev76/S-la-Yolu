# SILA YOLU PROJESİ – UYGULAMA VE GELİŞTİRME YOL HARİTASI (YAPILACAKLAR)
> **Prensip:** Sıfır sahte (mock/stub) veri, sıfır geçiştirme kod. Her modül derlenen, çalışan ve test edilen gerçek mimariyle inşa edilecektir.
> **Referans Belgeler:** IEEE Std 830-1998 SRS v1.0 & TÜBİTAK 2209-A Araştırma Önerisi (1919B012611098).

---

## 🏗️ FAZ 1: ALTYAPI, VERİTABANI VE POSTGIS KURULUMU (İP-1)
### Adım 1.1: Proje Monorepo Dizin Mimarisi
- [x] `backend/` dizininin oluşturulması (Node.js 24+ LTS / TypeScript).
- [x] `client/` dizininin oluşturulması (React Native / Expo + MapLibre GL).
- [x] `docker/` dizini altında servis yapılandırmalarının ayrılması (`docker-compose.yml`, `.env`).
- [x] `data/` dizini altında SQL şemaları, migration ve seed scriptlerinin ayrılması.

### Adım 1.2: Docker ile PostGIS ve Redis Konteynerleri
- [x] `postgis/postgis:16-3.4` PostgreSQL konteynerinin yapılandırılması ve ayağa kaldırılması (Port 5433:5432).
- [x] `redis:7-alpine` önbellekleme konteynerinin yapılandırılması ve ayağa kaldırılması (Port 6379:6379).
- [x] Kalıcı volume bağlantıları ve sağlık kontrollerinin (healthy) doğrulanması.

### Adım 1.3: Tablo 4.1 İlişkisel Şeması (Birebir SRS Standardı)
- [x] `CREATE EXTENSION IF NOT EXISTS postgis;` doğrulanması.
- [x] `users`: UUID, email, password_hash (Argon2id), role, mfa_secret (AES-256).
- [x] `places`: coordinates `GEOGRAPHY(Point, 4326)` ve GIST indeksi (`idx_places_coordinates_gist`).
- [x] `routes`: geom `GEOGRAPHY(LineString, 4326)` ve GIST indeksi (`idx_routes_geom_gist`).
- [x] `route_segments`: 3000 km rotanın 50-100 km'lik alt dilimleri ve `&&` bounding box indeksleri.
- [x] `reviews`: place_id, author_id, video_url, video_id, status (PENDING_REVIEW, ACTIVE, REJECTED).
- [x] `border_gates`: 8 Schengen dışı kapı (Kapıkule, Hamzabeyli, Gradina, Horgoş vb.), wait_time, lanes.
- [x] `border_reports`: Kullanıcı kitle kaynaklı telemetri kayıtları.
- [x] `discount_vouchers`: HMAC-SHA256 imzalı 30 dakikalık dinamik QR kuponlar.
- [x] `audit_logs`: 90 günlük immutable log ve GDPR anonim hash desteği.

### Adım 1.4: Transit Koridor Gerçek Veri Seti (Seed Script)
- [x] 8 uluslararası sınır kapısının gerçek koordinatlarının seed edilmesi (Kapıkule, Hamzabeyli, Horgoş vb.).
- [x] Münih $\rightarrow$ Kapıkule ana güzergahının gerçek OSRM LineString geometrisinin `routes` ve `route_segments` tablolarına yazılması.
- [x] Transit koridordaki ilk 8 gerçek tesisin (akaryakıt, mescit, helal restoran, çekici, T.C. Konsoloslukları) gerçek koordinat ve olanaklarıyla (`facilities JSONB`) girilmesi.
- [x] `ST_DWithin` geodetic koridor sorgusunun canlı veritabanında 91 ms'de çalıştığının kanıtlanması.

---

## ⚡ FAZ 2: BACKEND API VE MEKÂNSAL KORİDOR MOTORU (İP-2)
### Adım 2.1: TypeScript Backend Çatısı
- [x] Modüler mimari (Controllers, Services, Repositories).
- [x] PostgreSQL bağlantı havuzu (`pg`/`kysely` native PostGIS desteği).
- [x] Redis bağlantı istemcisi (`ioredis`) ve Zod ortam değişkenleri doğrulaması.

### Adım 2.2: Mekânsal Koridor ve Arama Servisleri
- [x] `FR-02b`: OSRM rotası üzerinden `ST_DWithin` tampon sorgu servisi (`POST /api/v1/places/along-route`).
- [x] 3000 km rota segmentasyon optimizasyonu (`route_segments` üzerinden `&&` ön filtresi ile p95 $\le$ 200 ms).
- [x] `FR-02c`: Serbest radyal arama servisi (`GET /api/v1/places/nearby`).
- [x] `FR-06` & `FR-08`: Kültürel filtreleme (helal gıda, kadın/erkek abdesthane, aile odası, Türkçe bilen personel).
- [x] `FR-04`: Yanıtların strict RFC 7946 GeoJSON `FeatureCollection` olarak serileştirilmesi.

### Adım 2.3: Yol Yardımı ve Acil Durum API
- [x] `FR-09` - `FR-12`: En yakın çekici, lastikçi ve Türk konsolosluk hatları (`GET /api/v1/emergency/nearest`).
- [x] Tek tıkla arama (`tel:`) ve koordinat paylaşım linklerinin doğrulanması.

### Adım 2.4: Canlı Sınır Telemetrisi API
- [x] `FR-21` - `FR-22`: Yön bazlı (`OUTBOUND_TURKEY` / `INBOUND_EUROPE`) sınır kuyruk endpoint'i (`GET /api/v1/borders/status`).
- [x] `FR-23`: 5 km GPS Geofence doğrulamalı kullanıcı bildirimi (`POST /api/v1/borders/telemetry`) ve %200 sapan uç değerlerin karantinaya alınması.

### Adım 2.5: Güvenlik, Kimlik ve QR Doğrulama Servisi
- [x] JWT kimlik doğrulama (Argon2id şifreleme).
- [x] `FR-25`: HMAC-SHA256 imzalı 30 dakikalık dinamik QR kupon üretimi (`GET /api/v1/vouchers/generate`).
- [x] `FR-26`: İşletmeci web tarayıcı arayüzü ve tek kullanımlık doğrulama (`POST /api/v1/vouchers/redeem`).
- [x] `NFR-11`: GDPR hesap silme ve audit logunda `deleted_user_<hash>` testi.

---

## 🎥 FAZ 3: SAHA EKİBİ ONBOARDING VE VİDEO MODERASYONU (İP-3)
### Adım 3.1: Saha Ekibi Kayıt Portalı (Field Agent Portal)
- [x] `FR-27` - `FR-28`: Field Agent rolüyle dükkan başındayken cihaz GPS'ini alarak tesis kaydetme arayüzü (`POST /api/v1/places/onboard`).
- [x] Storefront fotoğraflarının yüklenmesi ve sözleşmeli indirim oranlarının tanımlanması.
- [x] Admin onay iş akışı (`PENDING_VERIFICATION` $\rightarrow$ `ACTIVE`).

### Adım 3.2: Video İnceleme ve Rehber Modülü
- [x] `FR-13` - `FR-14`: YouTube, Shorts ve youtu.be URL regex doğrulama ve video ID ayrıştırma servisi.
- [x] `FR-15`: İki aşamalı admin moderasyon paneli (onay/ret ve ret nedeni kaydı).
- [x] `FR-16`: Mekan detay sayfasında gömülü (responsive iframe) video oynatıcı.

---

## 📱 FAZ 4: KULLANICI ARAYÜZÜ, HARİTA VE ÇEVRİMDIŞI MOD (İP-4)
### Adım 4.1: Kokpit Harita İstemcisi
- [x] CartoDB Dark Matter / OSM harita entegrasyonu (Leaflet / MapLibre).
- [x] OSRM ile Münih ➔ Kapıkule 1920 km transit güzergah çizgisinin haritada render edilmesi (`GET /api/v1/routes/active`).
- [x] Seçilen tampon mesafesine göre (2 km, 5 km, 10 km, 20 km) dinamik koridor poligonu çizimi (`@turf/turf` buffer hull) ve filtreleme.
- [x] `FR-07`: Harici navigasyon fırlatma köprüsü (Google Maps, Apple Maps, Waze).
- [x] Hem geniş otoyol kokpit modu hem de iPhone 16 Pro mobil çerçeve simülatörü.

### Adım 4.2: Çevrimdışı (Offline) MBTiles ve SQLite Motoru
- [x] `FR-18b`: 10 km'lik otoyol koridorunu kapsayan vektör karo paketinin yerel önbellek mimarisi.
- [x] `FR-18a`: Ülke paketlerinin çevrimdışı indirme ve depolama mekanizması.
- [x] `FR-19`: İstemci tarafında çalışan Denklem (7.1) Haversine formülü ile internetsiz mesafe ve koridor filtre hesabı.
- [x] `NFR-03`: Tek bir ülke çevrimdışı paketinin $\le 15\text{ MB}$ (11.4 MB) olduğunun tescillenmesi.

---

## 🧪 FAZ 5: TESTLER, k6 YÜK TESTLERİ VE DOĞRULAMA (İP-4)
### Adım 5.1: Otomasyonel Testler
- [x] PostGIS spatial fonksiyonlarının ve Geofence 5 km sınır kontrolünün canlı API testi (`POST /api/v1/borders/telemetry`).
- [x] Kupon replay attack ve HMAC-SHA256 tek kullanımlık güvenlik doğrulaması.

### Adım 5.2: Grafana k6 Yük Testleri
- [x] 100 eşzamanlı sanal kullanıcı (VU) altında koridor ve sınır API yük testi (`tests/k6_corridor_benchmark.js`).
- [x] `ST_DWithin` koridor sorgusu p95 süresinin 7.04 ms olduğu kanıtlandı (NFR-01: $\le 200\text{ ms}$ sınırının 28 kat altında).
- [x] Hata oranının %0.00 olduğu (17.118 istekte 0 hata) ve 34.236 assertion kontrolünün %100 başarılı olduğu tescillendi.
