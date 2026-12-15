# SILA YOLU BİLİŞİM PLATFORMU
## Proje Tanımı, Mimari Tasarım, Kapsam ve Yol Haritası Dokümantasyonu

**Proje Adı:** Sıla Yolu (Web & Mobil Ekosistemi)  
**Tarih:** Ekim 2026  
**Doküman Sürümü:** v1.0.0  
**Hazırlayan:** AYBÜ Yazılım Mühendisliği & Sıla Yolu Yazılım Direktörlüğü  
**Hedef Kitle:** Proje Ortakları, Yatırımcılar, Saha Ekibi, Akademik Kurul (AYBÜ Bitirme Projesi)

---

## 1. YÖNETİCİ ÖZETİ (EXECUTIVE SUMMARY)

### 1.1. Problem Tanımı
Her yıl yüz binlerce gurbetçi vatandaşımız Avrupa ülkelerinden (başta Almanya, Avusturya, Hollanda, Fransa, Belçika ve İsviçre olmak üzere) Türkiye’ye karayoluyla seyahat etmektedir. Bu seyahat esnasında yaşanan temel zorluklar şunlardır:
1. **Güvenilir ve Kültürel Olarak Uygun Noktaların Bulunamaması:** Helal gıda sunan restoranlar, ibadet edilebilecek temiz camiler/mescitler, ailelerin güvenle konaklayabileceği oteller ve Türkçe iletişim kurulabilecek işletmeler dağınık haldedir.
2. **Yüksek Dolaşım (Roaming) ve İnternet Maliyetleri:** Özellikle Sırbistan, Kuzey Makedonya gibi AB dışı transit ülkelerde mobil internet erişimi oldukça pahalıdır veya kesintilidir.
3. **Sınır Kapısı ve Rota Belirsizlikleri:** Canlı bekleme süreleri, yol çalışmaları, radar/güvenlik uyarıları ve alternatif rotalar tek bir merkezden organize şekilde takip edilememektedir.
4. **Partner İşletmelerle Güven Bağı:** Yol üstündeki esnaf ile yolcular arasında doğrudan bir indirim, referans ve güven ağı eksikliği vardır.

### 1.2. Çözüm ve Projenin Vizyonu
**Sıla Yolu Projesi**, karayoluyla yolculuk yapan gurbetçilere kesintisiz, güvenli ve konforlu bir yolculuk deneyimi sunan dijital bir yol arkadaşıdır. 
- **1. Aşamada (Web Platformu):** Rota üzerindeki ve yakındaki anlaşmalı otel, restoran, cami, anıt ve dinlenme tesislerini listeleyen, şehir ve sınır rehberleri sunan zengin bir vitrin/katalog.
- **2. Aşamada (Mobil Uygulama):** Canlı GPS rota koridoru araması, harita tabanlı gezinti, çevrimdışı (offline) çalışma desteği, sınır kapısı yoğunluk bildirimleri ve anlaşmalı işletmelerde geçerli QR indirim/sadakat sistemi sunan hibrit mobil platform.

---

## 2. PAYDAŞLAR VE ROL DAĞILIMI

| Paydaş | Rol ve Sorumluluk |
|---|---|
| **Yazılım & Teknoloji Birimi** | Tüm web, mobil, API, veritabanı, bulut altyapısı ve yönetim panellerinin uçtan uca tasarımı, geliştirilmesi, güvenliği ve yayına alınması. |
| **Saha ve İş Geliştirme Ekibi** | Rota üzerindeki (Almanya - Türkiye koridoru) esnaf, restoran, otel ve tesislerle yüz yüze görüşmeler yapılması, sözleşmelerin imzalanması ve sisteme partner veri girişinin koordine edilmesi. |
| **İçerik & Moderasyon Ekibi** | Tarihi anıtlar, camiler, şehir rehberleri ve sınır kapısı güncel bilgilerinin doğrulanması, kullanıcı yorum ve puanlarının denetlenmesi. |
| **Akademik Değerlendirme (AYBÜ)** | Yazılım mühendisliği metodolojileri, coğrafi veri algoritmaları, sistem performans analizleri ve bitirme tezi gereksinimlerinin denetimi. |

---

## 3. PROJE FAZLARI VE GELİŞTİRME PLANI

Proje, pazara hızlı çıkış (Time-to-Market) ve sahadan toplanacak verilerin erkenden değerlendirilebilmesi amacıyla **2 ana faza** ayrılmıştır:

```
+--------------------------------------------------------------------------+
| FAZ 1: WEB PLATFORMU & PARTNER YÖNETİM PANELİ (MVP)                      |
| -> Konum & Rota Filtreleme                                               |
| -> Partner İşletme Sayfaları & İndirim Kuponları                         |
| -> Cami, Anıt, Otel, Türk Restoranları Kataloğu                          |
| -> Sınır Kapıları ve Rota Rehberi                                        |
| -> Saha Ekibi İçin Admin / Partner Portalı                               |
+--------------------------------------------------------------------------+
                                    │
                                    ▼
+--------------------------------------------------------------------------+
| FAZ 2: MOBİL UYGULAMA (iOS & Android)                                    |
| -> İnteraktif Harita & Canlı GPS Rota Koridoru Takibi                    |
| -> ÇEVRİMDIŞI (Offline) Harita ve POI Desteği (Roaming Tasarrufu)         |
| -> Push Bildirimleri (Sınır kapısı bekleme süreleri & Acil durumlar)     |
| -> QR Kod Tabanlı Anlaşmalı İndirim Doğrulama                            |
+--------------------------------------------------------------------------+
```

### 3.1. FAZ 1: Web Platformu ve Yönetim Portalı (MVP)
Web platformu, gurbetçilerin seyahat planlaması yapabileceği ve saha ekibinin kaydettiği anlaşmalı işletmelerin sergileneceği ana vitrindir.

#### Temel Özellikler:
1. **Konum ve Ülke/Şehir Bazlı Listeleme:**
   - Kullanıcının mevcut konumuna göre "Yakınımdaki Yerler" modülü.
   - Transit ülkelere göre filtreleme: Almanya, Avusturya, Macaristan, Sırbistan, Bulgaristan, Romanya, Kuzey Makedonya, Yunanistan, Türkiye.
2. **Kategori ve Özellik Filtreleme:**
   - **Yeme-İçme:** Türk Restoranları, Helal Sertifikalı Tesisler, 7/24 Açık Yerler, Çocuk Oyun Alanı, Aile Salonu.
   - **Konaklama:** Anlaşmalı Oteller, Güvenli Otoparkı Olan Oteller, Aile Odaları.
   - **İbadet:** Camiler, Mescitler, Abdesthane olanakları, Cuma namazı vakitleri.
   - **Kültür & Ziyaret:** Tarihi Türk/Osmanlı anıtları, tarihi köprüler ve önemli dinlenme durakları.
   - **Teknik/Yardım:** Türk oto tamircileri, lastikçiler, çekici hizmetleri, konsolosluk ve acil yardım numaraları.
3. **Partner Profil Sayfaları:**
   - Fotoğraf galerisi, açık adres, Google Haritalar / Apple Haritalar yol tarifi butonu.
   - Çalışma saatleri, menü özeti, sunulan olanaklar (Wi-Fi, Ücretsiz Otopark vb.).
   - Sıla Yolu Kullanıcılarına Özel İndirim & Fırsat Rozeti.
4. **Sınır Kapıları Bilgilendirme Modülü:**
   - Kapıkule, İpsala, Hamzabeyli, Dereköy, Horgoş, Gradina vb. kapıların güncel durumu ve genel kurallar.
5. **Yönetim ve Saha Ekibi Paneli (Admin CMS):**
   - Saha ekibinin anlaştığı işletmelerin fotoğraflarını, GPS koordinatlarını, iletişim bilgilerini ve indirim detaylarını hızlıca sisteme girebileceği kolay arayüz.

---

### 3.2. FAZ 2: Mobil Uygulama (iOS & Android)
Mobil uygulama, yolculuk anında araçta birebir aktif olarak kullanılacak navigasyon ve asistan aracıdır.

#### Web'den Farkı ve Mobil Avantajları:
1. **İnteraktif Canlı Harita Modu:**
   - Kullanıcı harita üzerinde seyahat ederken rotasını çizer.
   - **Rota Koridoru Algoritması (Route Corridor Matching):** Rotanın 5-10 km sağına veya soluna düşen anlaşmalı mekanları haritada özel ikonlarla gösterir; rotadan fazla sapmadan ihtiyaç gidermeyi sağlar.
2. **Çevrimdışı (Offline) Mod – Hayati Fonksiyon:**
   - Sırbistan ve Makedonya gibi ülkelerde internet paketi olmayan yolcular için belirlenen rota ve POI veritabanı önceden cihaza indirilebilir. İnternet yokken bile harita üzerinde en yakın anlaşmalı Türk tesisi veya cami bulunabilir.
3. **Canlı Uyarı ve Push Bildirim Sistemi:**
   - "Kapıkule sınır kapısında yoğunluk 3 saatin üzerine çıktı, Dereköy kapısına yönelmek ister misiniz?" tarzı dinamik bildirimler.
   - "Önünüzdeki 15 km içinde Sıla Yolu anlaşmalı %10 indirimli tesis var" bildirimleri.
4. **Tek Tıkla Navigasyona Aktarım:**
   - Seçilen işletmeyi doğrudan Google Maps, Apple Maps, Yandex veya Waze uygulamalarına rota olarak aktarma.
5. **QR Kod ile Kampanya Doğrulama:**
   - Kullanıcı işletmeye gittiğinde telefonundan gösterdiği QR kod ile anlaşmalı indirimi anında uygulatabilir.

---

## 4. TEKNOLOJİK MİMARİ VE YAZILIM YIĞINI (TECH STACK)

AYBÜ Yazılım Mühendisliği kalite standartlarına uygun, modüler, mikro-servis veya temiz monolit (Clean Architecture) prensiplerine dayalı yapı:

```
[ Mobil Uygulama (React Native) ]      [ Web Portalı (Next.js) ]
                │                                    │
                └───────────────┬────────────────────┘
                                │ HTTPS / REST / GeoJSON
                                ▼
                   [ API Gateway / Backend ]
               (NestJS / Node.js veya FastAPI)
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
[ PostgreSQL + PostGIS ]  [ Redis Cache ]     [ AWS S3 / Cloudflare R2 ]
 (Coğrafi Mekansal DB)   (Hızlı Yanıt & Oturum)  (İşletme Görselleri & Medya)
```

### 4.1. Katman Seçimleri:
1. **Web Frontend:** **Next.js (React) + Tailwind CSS**
   - *Gerekçe:* Yüksek SEO performansı, hızlı sayfa yüklenmesi (Server-Side Rendering), mobil uyumlu (responsive) tasarım.
2. **Mobil Frontend:** **React Native (Expo) veya Flutter**
   - *Gerekçe:* Tek bir kod tabanıyla hem iOS hem de Android için eşzamanlı çıktı alma, native harita kütüphaneleriyle yüksek performans.
3. **Backend API:** **Node.js (NestJS / TypeScript) veya Python (FastAPI)**
   - *Gerekçe:* Katı tip güvenliği (TypeScript), modüler yapı, yüksek eşzamanlı istek işleme kapasitesi.
4. **Veritabanı:** **PostgreSQL + PostGIS Eklentisi**
   - *Gerekçe:* Coğrafi koordinatlar, poligonlar, rota üzeri en yakın nokta (Nearest Neighbor - KNN) aramalarında dünyanın en güçlü ve standart açık kaynaklı çözümüdür.
5. **Harita ve Geocoding Servisleri:** **Mapbox / OpenStreetMap (Hibrit Çözüm)**
   - *Gerekçe:* Google Maps API maliyetleri yüksek ölçeklerde ciddi bir gider oluşturur. Web tarafında OpenStreetMap/Mapbox hibrit kullanımı sayesinde maliyet optimizasyonu sağlanır.
6. **Altyapı & Dağıtım:** **Docker, Cloudflare (CDN & Güvenlik), Hetzner/AWS (Avrupa Lokasyonlu)**

---

## 5. COĞRAFİ VERİ YÖNETİMİ VE ÖRNEK VERİTABANI ŞEMASI

Sistemin kalbinde koordinat bazlı ve rota odaklı veritabanı yatmaktadır.

### 5.1. İşletme/Nokta (Places / POI) Veri Modeli
- `id`: UUID (Benzersiz kimlik)
- `name`: İşletme/Nokta Adı
- `category`: `restaurant` | `hotel` | `mosque` | `monument` | `mechanic` | `gas_station`
- `country`: Ülke Kodu (DE, AT, HU, RS, BG, TR vb.)
- `city`: Şehir
- `address`: Açık adres
- `coordinates`: `GEOGRAPHY(Point, 4326)` (Enlem & Boylam)
- `is_partner`: Boolean (Anlaşmalı mı?)
- `partner_discount_details`: İndirim oranı ve kampanya şartları
- `facilities`: JSONB (Wi-Fi, Halal Food, Otopark, Aile Alanı, İbadethane vb.)
- `photos`: Array (Görsel bağlantıları)
- `phone`, `whatsapp`, `website`: İletişim bilgileri
- `status`: `pending` | `active` | `suspended`

### 5.2. Rota Koridoru Arama Algoritması (Spatial Query)
Bir kullanıcının rotası üzerindeki mekanları bulmak için PostGIS `ST_DWithin` fonksiyonu kullanılır:
```sql
-- Kullanıcının belirlediği rota çizgisinin (LineString) 10 km etrafındaki partner mekanlar
SELECT id, name, category, ST_Distance(coordinates, :user_route) AS distance_meters
FROM places
WHERE is_partner = true
  AND ST_DWithin(coordinates, :user_route, 10000) -- 10.000 metre (10 km)
ORDER BY distance_meters ASC;
```

---

## 6. SAHA OPERASYONLARI VE PARTNER ENTEGRASYON SÜRECİ

Saha ekibinin fiziksel olarak ziyaret edeceği işletmelerin sisteme dahil edilmesi şu adımlarla yürütülecektir:

```
[ 1. Saha Ziyareti ] ──────► [ 2. Mobil/Web Kayıt Formu ] ──────► [ 3. İçerik & GPS Onayı ]
(Yüz yüze görüşme,           (Ekip mekanın fotoğrafını çeker,     (Admin koordinatları ve
 sözleşme & indirim           konumunu alır, yetkiliye onaylatır)  detayları doğrular)
 mutabakatı)                                                              │
                                                                          ▼
[ 5. Görünürlük ]    ◄────── [ 4. Partner Kiti Teslimi ]  ◄────── [ Sistemde Yayında ]
(Gurbetçi yoldayken           (Cama yapıştırılan "Sıla Yolu        (Web ve Mobil haritada
 mekanı bulur & gider)         Özel İndirim Noktası" QR etiketi)   "Anlaşmalı Tesis" rozeti)
```

---

## 7. PROJE TAKVİMİ VE ZAMAN ÇİZELGESİ (ROADMAP)

Projenin gurbetçilerin yoğun seyahat dönemine (Haziran - Ağustos Sezonu) eksiksiz yetişmesi için planlanan takvim:

| Aşama | Süreç | Süre | Çıktı / Milestones |
|---|---|---|---|
| **Faz 0: Hazırlık & Tasarım** | UI/UX Tasarımları, Mimari Belirleme, Dokümantasyon Onayı | 2 Hafta | Figma Tasarımları, DB Şeması, API Dokümanı |
| **Faz 1.1: Web & Backend MVP** | Veritabanı kurulumu, REST API, Web Sitesi Arayüzü | 4 Hafta | Web sitesi yayında, mekan arama & filtreleme çalışır durumda |
| **Faz 1.2: Admin Portalı & Saha** | Saha ekibi veri giriş paneli, partner yönetim ekranı | 2 Hafta | Saha ekibi işletmeleri kaydetmeye başlar |
| **Faz 2.1: Mobil Uygulama Geliştirme**| Harita entegrasyonu, GPS takibi, Rota koridor algoritması | 5 Hafta | Mobil beta testi (TestFlight / APK) |
| **Faz 2.2: Çevrimdışı Mod & Bildirimler**| Offline veri tabanı indirme, Push servisleri, QR kod | 3 Hafta | Mobil uygulama son kontrolleri |
| **Lansman & Saha Kampanyası** | App Store / Play Store yayını, sosyal medya tanıtımları | Sürekli | Canlı Operasyon |

---

## 8. BENZER PROJE ANALİZLERİ VE LİTERATÜR / SEKTÖR KIYASLAMASI (BENCHMARKING)

Projenin akademik altyapısını güçlendirmek ve sektördeki başarılı uygulamalardan faydalanmak adına incelenen iki temel referans:

### 8.1. Bornova Miras Platformu (bornovamiras.com) İncelemesi
* **Teknolojik Altyapı:** Next.js, modern Tailwind tabanlı responsive mimari, etkileşimli harita (Interactive Map) ve zengin POI (Point of Interest) veri modeli.
* **Sıla Yolu İçin Esinlenilen Güçlü Yönler:**
  1. **Kategori ve Filtre Hiyerarşisi:** Dini yapılar, anıtlar, sivil mimari gibi ayrışmış kategorilerin Sıla Yolu'na uyarlanması: *Türk Restoranları*, *Helal Tesisler*, *Camiler/Mescitler*, *Güvenli Oteller*, *Türk Oto Tamircileri*.
  2. **Zengin Mekan Detay Sayfası:** Görsel galeri, çalışma saatleri, konum koordinatları, doğrudan Google Maps/Apple Maps navigasyon yönlendirmesi.
  3. **Rotalar (Thematic Routes) Mimarisi:** Bornova Miras'ta bulunan "Durak sayısı, toplam mesafe, tahmini süre ve durak durak gezinti" yapısı, Sıla Yolu'nda **"Alternatif Güzergahlar"** (Örn: Sırbistan Üzeri Klasik Rota, Romanya-Bulgaristan Rotası) şeklinde birebir uygulanacaktır.

### 8.2. Zagreb Turizm Kurulu Rehberi (TZGZ Step-by-Step Guide) İncelemesi
* **Format:** Çok dilli (İngilizce, Almanca, Hırvatça, Fransızca vb.) adım adım (Step-by-step) koridor gezi rehberi.
* **Sıla Yolu İçin Esinlenilen Güçlü Yönler:**
  1. **Adım Adım Durak Numaralandırması:** Almanya'dan çıkan bir yolcu için güzergah üzerindeki durakların harita koridorunda sıralı (1. Durak, 2. Durak...) bir akışla sunulması.
  2. **Çok Dilli Yapı (i18n):** Özellikle Avrupa'da doğup büyüyen 3. ve 4. nesil Türk gençleri için Türkçe'nin yanında **Almanca** ve **İngilizce** dil desteğinin mimaride zorunlu tutulması.

---

## 9. RİSK ANALİZİ VE ÖNLEYİCİ AKSİYONLAR

1. **Risk:** AB dışındaki ülkelerde kullanıcıların internetinin olmaması.  
   *Aksiyon:* Mobil uygulamada "Yola Çıkmadan Rotayı İndir" butonu ile mekanların ve temel haritanın çevrimdışı (offline) önbelleğe alınması.
2. **Risk:** Google Maps API kullanım ücretlerinin artması.  
   *Aksiyon:* Harita altyapısında OpenStreetMap (OSM) / Mapbox hibrit mimarisinin kurgulanması; sunucu önbelleklemesi (caching) ile sorgu maliyetlerinin düşürülmesi.
3. **Risk:** Saha ekibinin kaydettiği konumların hatalı girilmesi.  
   *Aksiyon:* Yönetim panelinde harita üzerinden koordinat doğrulama ve onay mekanizması kurulması.

---

## 10. SONUÇ VE SONRAKİ ADIMLAR

Bu dokümantasyon, Sıla Yolu projesinin teknik temellerini, akademik gereksinimlerini ve saha iş birlikleriyle büyüme stratejisini net bir şekilde ortaya koymaktadır.

**Ortaklarla İlk Toplantı Sonrası İletişim Aksiyonu:**
1. Bu dokümanın paydaşlarla paylaşılması ve onay alınması.
2. Saha ekibi için veri toplama şablonunun (Google Forms / Basit Mobil Form) derhal devreye sokulması.
3. Web MVP arayüz tasarımlarının başlatılması.
