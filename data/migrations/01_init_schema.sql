-- =============================================================================
-- Sıla Yolu Relational PostGIS Database Schema (Official Baseline)
-- Conforming to: IEEE Std 830-1998 SRS Table 4.1 & TÜBİTAK 2209-A (1919B012611098)
-- Strict Geodetic Architecture: GEOGRAPHY(Point, 4326) and GEOGRAPHY(LineString, 4326)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) DEFAULT 'TRAVELER' CHECK (role IN ('TRAVELER', 'PARTNER', 'FIELD_AGENT', 'ADMIN')),
    mfa_enabled BOOLEAN DEFAULT false,
    mfa_secret VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Places & Facilities (PostGIS GEOGRAPHY Point)
CREATE TABLE IF NOT EXISTS places (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN (
        'REST_AREA', 'FUEL_STATION', 'HALAL_RESTAURANT', 'MOSQUE',
        'HOTEL_MOTEL', 'TIRE_REPAIR', 'VEHICLE_MECHANIC', 'ROADSIDE_ASSISTANCE', 'BORDER_GATE'
    )),
    country_code CHAR(2) NOT NULL,
    city VARCHAR(100),
    address TEXT,
    coordinates GEOGRAPHY(Point, 4326) NOT NULL,
    phone VARCHAR(50),
    whatsapp VARCHAR(50),
    website VARCHAR(255),
    is_partner BOOLEAN DEFAULT false,
    partner_discount_rate INTEGER DEFAULT 0,
    partner_discount_terms TEXT,
    facilities JSONB DEFAULT '{}'::jsonb,
    photos TEXT[] DEFAULT ARRAY[]::TEXT[],
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('PENDING_VERIFICATION', 'ACTIVE', 'INACTIVE', 'REJECTED')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Reviews & Multimedia Video Submissions
CREATE TABLE IF NOT EXISTS reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    author_name VARCHAR(100) DEFAULT 'Anonymous Traveler',
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    video_url VARCHAR(500),
    video_id VARCHAR(50),
    video_platform VARCHAR(50) DEFAULT 'YOUTUBE',
    status VARCHAR(20) DEFAULT 'PENDING_REVIEW' CHECK (status IN ('PENDING_REVIEW', 'ACTIVE', 'REJECTED')),
    rejection_reason TEXT,
    moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    moderated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Border Checkpoints
CREATE TABLE IF NOT EXISTS border_gates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    from_country CHAR(2) NOT NULL,
    to_country CHAR(2) NOT NULL,
    coordinates GEOGRAPHY(Point, 4326) NOT NULL,
    is_schengen_border BOOLEAN DEFAULT true,
    status_alert VARCHAR(50) DEFAULT 'NORMAL' CHECK (status_alert IN ('NORMAL', 'BUSY', 'HEAVY_DELAY', 'CLOSED')),
    wait_time_minutes_outbound INTEGER DEFAULT 0,
    wait_time_minutes_inbound INTEGER DEFAULT 0,
    open_lanes INTEGER DEFAULT 4,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Crowdsourced Border Reports (5 km Geofence Telemetry)
CREATE TABLE IF NOT EXISTS border_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gate_id UUID NOT NULL REFERENCES border_gates(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    direction VARCHAR(20) NOT NULL CHECK (direction IN ('OUTBOUND_TURKEY', 'INBOUND_EUROPE')),
    wait_time_minutes INTEGER NOT NULL CHECK (wait_time_minutes >= 0 AND wait_time_minutes <= 1440),
    user_coordinates GEOGRAPHY(Point, 4326) NOT NULL,
    distance_to_gate_meters DOUBLE PRECISION NOT NULL,
    is_quarantined BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Routes (PostGIS GEOGRAPHY LineString)
CREATE TABLE IF NOT EXISTS routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    origin_city VARCHAR(100) NOT NULL,
    destination_city VARCHAR(100) NOT NULL,
    distance_km DOUBLE PRECISION NOT NULL,
    duration_typical_hours DOUBLE PRECISION NOT NULL,
    geom GEOGRAPHY(LineString, 4326) NOT NULL,
    is_scenic_alternative BOOLEAN DEFAULT false,
    scenic_description TEXT,
    scenic_video_url VARCHAR(500),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Route Segments (50-100 km Bounding Box Optimization)
CREATE TABLE IF NOT EXISTS route_segments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    segment_index INTEGER NOT NULL,
    start_km DOUBLE PRECISION NOT NULL,
    end_km DOUBLE PRECISION NOT NULL,
    geom GEOGRAPHY(LineString, 4326) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Dynamic Discount Vouchers (HMAC-SHA256 Signed QR)
CREATE TABLE IF NOT EXISTS discount_vouchers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    voucher_code VARCHAR(64) UNIQUE NOT NULL,
    hmac_signature VARCHAR(128) NOT NULL,
    discount_percentage INTEGER NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    is_redeemed BOOLEAN DEFAULT false,
    redeemed_at TIMESTAMPTZ,
    merchant_device_info TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Immutable Audit Logs (90-Day Retention, GDPR Hash)
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    user_identifier_hash VARCHAR(64),
    event_type VARCHAR(100) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================================================
-- Spatial Indexes (GIST) - Pure Geodetic Indexing
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_places_coordinates_gist ON places USING GIST (coordinates);
CREATE INDEX IF NOT EXISTS idx_places_category ON places (category);
CREATE INDEX IF NOT EXISTS idx_places_status ON places (status);
CREATE INDEX IF NOT EXISTS idx_places_country ON places (country_code);
CREATE INDEX IF NOT EXISTS idx_places_facilities_gin ON places USING GIN (facilities);

CREATE INDEX IF NOT EXISTS idx_border_gates_coordinates_gist ON border_gates USING GIST (coordinates);
CREATE INDEX IF NOT EXISTS idx_border_reports_gate ON border_reports (gate_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_border_reports_coordinates_gist ON border_reports USING GIST (user_coordinates);

CREATE INDEX IF NOT EXISTS idx_routes_geom_gist ON routes USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_route_segments_geom_gist ON route_segments USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_route_segments_route_id ON route_segments (route_id, segment_index);

CREATE INDEX IF NOT EXISTS idx_discount_vouchers_code ON discount_vouchers (voucher_code);
CREATE INDEX IF NOT EXISTS idx_discount_vouchers_user ON discount_vouchers (user_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at DESC);

-- =========================================================================
-- 10. Official Diplomatic Consulates & Emergency Hotlines (PostGIS Sorted)
-- =========================================================================
CREATE TABLE IF NOT EXISTS consulates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_code CHAR(2) NOT NULL UNIQUE,
    country_name VARCHAR(100) NOT NULL,
    mission_name VARCHAR(200) NOT NULL,
    phone_emergency VARCHAR(50) NOT NULL,
    phone_tel_url VARCHAR(60) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    coordinates GEOGRAPHY(Point, 4326) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consulates_coordinates_gist ON consulates USING GIST (coordinates);

