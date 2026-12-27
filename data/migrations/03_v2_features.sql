-- =============================================================================
-- Migration 03: Live Road Alerts, EV Charging Stations & Multi-Route Corridors
-- =============================================================================

-- 1. Extend places.category CHECK constraint to include EV_CHARGING
ALTER TABLE places DROP CONSTRAINT IF EXISTS places_category_check;
ALTER TABLE places ADD CONSTRAINT places_category_check CHECK (
    category IN (
        'REST_AREA', 'FUEL_STATION', 'HALAL_RESTAURANT', 'MOSQUE',
        'HOTEL_MOTEL', 'TIRE_REPAIR', 'VEHICLE_MECHANIC',
        'ROADSIDE_ASSISTANCE', 'BORDER_GATE', 'EV_CHARGING'
    )
);

-- 2. Crowdsourced Live Road Alerts (Police/Radar, Roadwork, Road Closure, Accident)
CREATE TABLE IF NOT EXISTS road_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    alert_type VARCHAR(25) NOT NULL CHECK (alert_type IN ('POLICE', 'ROADWORK', 'ROAD_CLOSURE', 'ACCIDENT')),
    title VARCHAR(180) NOT NULL,
    description TEXT,
    country_code CHAR(2) NOT NULL,
    highway_name VARCHAR(60),
    coordinates GEOGRAPHY(Point, 4326) NOT NULL,
    reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reporter_name VARCHAR(100) DEFAULT 'Sıla Yolu Sürücüsü',
    confirmations INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '6 hours'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_road_alerts_geom_gist ON road_alerts USING GIST (coordinates);
CREATE INDEX IF NOT EXISTS idx_road_alerts_active ON road_alerts (expires_at DESC);

-- Seed initial realistic active road alerts along the corridor
INSERT INTO road_alerts (id, alert_type, title, description, country_code, highway_name, coordinates, reporter_name, confirmations, expires_at)
VALUES
(
    '11111111-2222-4333-8444-555555555501',
    'POLICE',
    'Radar & Polis Kontrolü (Velika Plana Çıkışı)',
    'Belgrad–Niş E75 istikametinde ortalama hız ölçümü ve gişe çıkışı radar kontrolü aktif.',
    'RS', 'E75 / A1',
    ST_SetSRID(ST_MakePoint(21.0830, 44.3335), 4326)::geography,
    'Murat K. (Münih → Ankara)', 9, NOW() + INTERVAL '48 hours'
),
(
    '11111111-2222-4333-8444-555555555502',
    'ROADWORK',
    'M5 Otoyolu Tek Şerit Yol Çalışması (Szeged Kuzey)',
    'Horgoş sınırına 25 km kala 4 km boyunca sol şerit kapalı, hız sınırı 80 km/s.',
    'HU', 'M5',
    ST_SetSRID(ST_MakePoint(20.0950, 46.3200), 4326)::geography,
    'Kemal Y. (Stuttgart → Kayseri)', 6, NOW() + INTERVAL '48 hours'
),
(
    '11111111-2222-4333-8444-555555555503',
    'ROAD_CLOSURE',
    'Trakia A1 Viyadük Bakımı — Yan Yola Yönlendirme',
    'Pazardzhik–Plovdiv arasında gece bakım çalışması nedeniyle trafik servis yoluna aktarılıyor.',
    'BG', 'A1 Trakia',
    ST_SetSRID(ST_MakePoint(24.4800, 42.1850), 4326)::geography,
    'Hasan D. (Viyana → Konya)', 4, NOW() + INTERVAL '48 hours'
),
(
    '11111111-2222-4333-8444-555555555504',
    'POLICE',
    'Vinyet & Polis Denetimi (Nickelsdorf Öncesi)',
    'Avusturya–Macaristan geçişi öncesi dijital vinyet ve kemer kontrol noktası.',
    'AT', 'A4 Ostautobahn',
    ST_SetSRID(ST_MakePoint(17.0200, 47.9550), 4326)::geography,
    'Selim A. (Frankfurt → Sivas)', 7, NOW() + INTERVAL '48 hours'
)
ON CONFLICT (id) DO UPDATE SET expires_at = NOW() + INTERVAL '48 hours';

-- 3. Seed Real Corridor EV High-Power Fast Charging Hubs (EV_CHARGING) + Alt Route Stops
INSERT INTO places (
    slug, name, category, country_code, city, address, coordinates,
    phone, is_partner, partner_discount_rate, partner_discount_terms, facilities, photos, status
)
VALUES
(
    'ionity-irschenberg-a8-de',
    'IONITY A8 Irschenberg 350 kW Süper Hızlı Şarj',
    'EV_CHARGING', 'DE', 'Irschenberg', 'Autobahn A8, Ausfahrt 99, 83737 Irschenberg',
    ST_SetSRID(ST_MakePoint(11.9110, 47.8315), 4326)::geography,
    '+498000001234', false, 0, NULL,
    '{"has_ev_charging": true, "ev_max_kw": 350, "ev_plug_count": 6, "ev_connector": "CCS2", "is_24_7_open": true, "has_secure_parking": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'ionity-parndorf-a4-at',
    'IONITY & Tesla Supercharger Parndorf A4 (350 kW)',
    'EV_CHARGING', 'AT', 'Parndorf', 'A4 Ostautobahn, Designer Outlet Park, 7111 Parndorf',
    ST_SetSRID(ST_MakePoint(16.8475, 47.9775), 4326)::geography,
    '+43800297542', false, 0, NULL,
    '{"has_ev_charging": true, "ev_max_kw": 350, "ev_plug_count": 12, "ev_connector": "CCS2 / Tesla", "is_24_7_open": true, "has_secure_parking": true, "has_family_hall": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1647166545674-ce28f93bd050?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'tesla-mol-szeged-m5-hu',
    'Tesla Supercharger & MOL Plugee Szeged M5 (250 kW)',
    'EV_CHARGING', 'HU', 'Szeged', 'M5 Autópálya, 6728 Szeged (Horgoş öncesi son hızlı şarj)',
    ST_SetSRID(ST_MakePoint(20.1180, 46.2780), 4326)::geography,
    '+3680018500', true, 10, 'Sıla Yolu üyelerine şarj süresince kafede %10 indirim',
    '{"has_ev_charging": true, "ev_max_kw": 250, "ev_plug_count": 8, "ev_connector": "CCS2 / Tesla", "is_24_7_open": true, "has_secure_parking": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1593941707874-ef25b8b4a92b?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'chargego-nis-e75-rs',
    'Charge&GO E75 Niş Süper Şarj İstasyonu (180 kW)',
    'EV_CHARGING', 'RS', 'Niš', 'Autoput E75 Petrol Station Nais, 18000 Niš',
    ST_SetSRID(ST_MakePoint(21.8595, 43.3560), 4326)::geography,
    '+381113109900', true, 10, 'Şarj + restoran kombosunda %10 Sıla Yolu avantajı',
    '{"has_ev_charging": true, "ev_max_kw": 180, "ev_plug_count": 4, "ev_connector": "CCS2 / CHAdeMO", "is_24_7_open": true, "speaks_turkish": true, "has_secure_parking": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'eldrive-plovdiv-a1-bg',
    'Eldrive A1 Trakia Plovdiv 300 kW Hızlı Şarj Hub',
    'EV_CHARGING', 'BG', 'Plovdiv', 'A1 Trakia Highway km 126, 4000 Plovdiv',
    ST_SetSRID(ST_MakePoint(24.7520, 42.2080), 4326)::geography,
    '+35980011007', false, 0, NULL,
    '{"has_ev_charging": true, "ev_max_kw": 300, "ev_plug_count": 8, "ev_connector": "CCS2", "is_24_7_open": true, "has_secure_parking": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'trugo-zes-kapikule-tr',
    'Trugo & ZES Kapıkule Gümrük 180 kW Hızlı Şarj',
    'EV_CHARGING', 'TR', 'Edirne', 'Kapıkule Sınır Kapısı Girişi D100, 22100 Edirne',
    ST_SetSRID(ST_MakePoint(26.3690, 41.7090), 4326)::geography,
    '+908503399937', true, 15, 'Türkiye girişinde ilk şarj & çay molası %15 indirimli',
    '{"has_ev_charging": true, "ev_max_kw": 180, "ev_plug_count": 6, "ev_connector": "CCS2", "is_24_7_open": true, "speaks_turkish": true, "has_prayer_room": true, "has_secure_parking": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1647166545674-ce28f93bd050?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'zagreb-balkan-sofrasi-hr',
    'Bosna & Türk Mutfağı Zagreb A3 Mola Tesisi',
    'HALAL_RESTAURANT', 'HR', 'Zagreb', 'Autocesta A3 İvanja Reka, 10360 Zagreb',
    ST_SetSRID(ST_MakePoint(16.1280, 45.7920), 4326)::geography,
    '+38512004455', true, 10, 'Hırvatistan hattı yolcularına %10 helal menü indirimi',
    '{"is_halal_certified": true, "has_prayer_room": true, "speaks_turkish": true, "has_family_hall": true, "has_secure_parking": true, "has_ev_charging": true, "ev_max_kw": 150}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'uskup-vardar-mola-mk',
    'Üsküp Vardar Türk Tesisleri & Mescit (E75)',
    'REST_AREA', 'MK', 'Üsküp', 'E75 Petrovec Çıkışı, 1000 Skopje',
    ST_SetSRID(ST_MakePoint(21.6120, 41.9380), 4326)::geography,
    '+38923001122', true, 15, 'Makedonya–Yunanistan hattı aile menüsünde %15 indirim',
    '{"is_halal_certified": true, "has_prayer_room": true, "speaks_turkish": true, "has_family_hall": true, "has_secure_parking": true, "has_ablution_male": true, "has_ablution_female": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
),
(
    'selanik-egnatia-ev-rest-gr',
    'Selanik Egnatia A2 Dinlenme & 180 kW EV Şarj',
    'EV_CHARGING', 'GR', 'Selanik', 'Egnatia Odos A2 Kavala Yönü, 57008 Thessaloniki',
    ST_SetSRID(ST_MakePoint(22.9780, 40.6880), 4326)::geography,
    '+302310998877', false, 0, NULL,
    '{"has_ev_charging": true, "ev_max_kw": 180, "ev_plug_count": 6, "ev_connector": "CCS2", "is_24_7_open": true, "has_secure_parking": true}'::jsonb,
    ARRAY['https://images.unsplash.com/photo-1593941707874-ef25b8b4a92b?auto=format&fit=crop&w=900&q=80'],
    'ACTIVE'
)
ON CONFLICT (slug) DO NOTHING;

-- 4. Update Route 1 name cleanly & Add 2 Real Alternative Routes + Partitioned route_segments
UPDATE routes
SET name = 'Klasik Hat: Macaristan & Sırbistan (E75/E80)'
WHERE id = 'a1b2c3d4-e5f6-4a5b-8c7d-9e0f1a2b3c4d';

-- Route 2: Croatia & Slovenia Alternative (Bypass Hungary / Horgoš)
INSERT INTO routes (id, name, origin_city, destination_city, distance_km, duration_typical_hours, geom, is_scenic_alternative, scenic_description, is_active)
VALUES (
    'b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e',
    'Hırvatistan & Slovenya Hattı (Horgoş Alternatifi)',
    'München', 'Kapıkule (Edirne)', 1985, 21.5,
    ST_SetSRID(ST_MakeLine(ARRAY[
        ST_MakePoint(11.5820, 48.1351), -- München
        ST_MakePoint(13.0550, 47.8095), -- Salzburg
        ST_MakePoint(13.8506, 46.6111), -- Villach
        ST_MakePoint(14.5058, 46.0569), -- Ljubljana
        ST_MakePoint(15.9819, 45.8150), -- Zagreb
        ST_MakePoint(18.0156, 45.1603), -- Slavonski Brod
        ST_MakePoint(19.1069, 45.0528), -- Batrovci / Bajakovo
        ST_MakePoint(20.4489, 44.7866), -- Beograd
        ST_MakePoint(21.8958, 43.3209), -- Niš
        ST_MakePoint(22.8286, 42.9986), -- Gradina
        ST_MakePoint(23.3219, 42.6977), -- Sofia
        ST_MakePoint(24.7453, 42.1354), -- Plovdiv
        ST_MakePoint(26.3556, 41.7167)  -- Kapıkule
    ]), 4326)::geography,
    true,
    'Horgoş (HU-RS) kapısı aşırı yoğun olduğunda Slovenya ve Hırvatistan (Batrovci) üzerinden alternatif otoyol hattı.',
    true
) ON CONFLICT (id) DO NOTHING;

-- Route 3: Macedonia & Greece Alternative (Bypass Bulgaria / Kapıkule -> İpsala)
INSERT INTO routes (id, name, origin_city, destination_city, distance_km, duration_typical_hours, geom, is_scenic_alternative, scenic_description, is_active)
VALUES (
    'c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f',
    'Makedonya & Yunanistan Hattı (İpsala Alternatifi)',
    'München', 'İpsala (Edirne)', 2120, 22.5,
    ST_SetSRID(ST_MakeLine(ARRAY[
        ST_MakePoint(11.5820, 48.1351), -- München
        ST_MakePoint(16.3738, 48.2082), -- Wien
        ST_MakePoint(19.0402, 47.4979), -- Budapest
        ST_MakePoint(19.9744, 46.1780), -- Horgoš
        ST_MakePoint(20.4489, 44.7866), -- Beograd
        ST_MakePoint(21.8958, 43.3209), -- Niš
        ST_MakePoint(21.4254, 41.9981), -- Skopje (Üsküp)
        ST_MakePoint(22.5675, 41.1325), -- Evzoni
        ST_MakePoint(22.9444, 40.6401), -- Thessaloniki (Selanik)
        ST_MakePoint(24.4128, 40.9396), -- Kavala
        ST_MakePoint(25.8739, 40.8457), -- Alexandroupoli
        ST_MakePoint(26.3323, 40.9410)  -- İpsala / Kipi
    ]), 4326)::geography,
    true,
    'Bulgaristan ve Kapıkule yoğunluğundan kaçınmak için Makedonya ve Yunanistan Egnatia otoyolundan İpsala girişi.',
    true
) ON CONFLICT (id) DO NOTHING;

-- Partitioned GIST route_segments for Route 2 (Croatia/Slovenia)
DELETE FROM route_segments WHERE route_id IN ('b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e', 'c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f');

INSERT INTO route_segments (route_id, segment_index, start_km, end_km, geom) VALUES
('b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e', 1, 0, 450, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(11.5820, 48.1351), ST_MakePoint(13.0550, 47.8095), ST_MakePoint(13.8506, 46.6111), ST_MakePoint(14.5058, 46.0569)]), 4326)::geography),
('b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e', 2, 450, 1000, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(14.5058, 46.0569), ST_MakePoint(15.9819, 45.8150), ST_MakePoint(18.0156, 45.1603), ST_MakePoint(19.1069, 45.0528), ST_MakePoint(20.4489, 44.7866)]), 4326)::geography),
('b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e', 3, 1000, 1500, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(20.4489, 44.7866), ST_MakePoint(21.8958, 43.3209), ST_MakePoint(22.8286, 42.9986), ST_MakePoint(23.3219, 42.6977)]), 4326)::geography),
('b2c3d4e5-f6a7-4b6c-9d8e-0f1a2b3c4d5e', 4, 1500, 1985, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(23.3219, 42.6977), ST_MakePoint(24.7453, 42.1354), ST_MakePoint(26.3556, 41.7167)]), 4326)::geography),

('c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f', 1, 0, 700, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(11.5820, 48.1351), ST_MakePoint(16.3738, 48.2082), ST_MakePoint(19.0402, 47.4979)]), 4326)::geography),
('c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f', 2, 700, 1300, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(19.0402, 47.4979), ST_MakePoint(19.9744, 46.1780), ST_MakePoint(20.4489, 44.7866), ST_MakePoint(21.8958, 43.3209)]), 4326)::geography),
('c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f', 3, 1300, 1750, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(21.8958, 43.3209), ST_MakePoint(21.4254, 41.9981), ST_MakePoint(22.5675, 41.1325), ST_MakePoint(22.9444, 40.6401)]), 4326)::geography),
('c3d4e5f6-a7b8-4c7d-ae9f-1a2b3c4d5e6f', 4, 1750, 2120, ST_SetSRID(ST_MakeLine(ARRAY[ST_MakePoint(22.9444, 40.6401), ST_MakePoint(24.4128, 40.9396), ST_MakePoint(25.8739, 40.8457), ST_MakePoint(26.3323, 40.9410)]), 4326)::geography);
