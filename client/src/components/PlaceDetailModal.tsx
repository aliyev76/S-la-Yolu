import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Phone,
  Tag,
  Navigation,
  CheckCircle,
  Clock,
  ShieldCheck,
  Play,
  ExternalLink,
  MessageSquarePlus,
  Star,
  AlertTriangle,
  ScanLine,
  MessageCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { PlaceFeature, ReviewItem, UserAccount, VoucherResponse } from '../types';
import { SilaYoluApiService } from '../services/api';
import { formatCategory, formatCountry } from '../utils/labels';

interface PlaceDetailModalProps {
  place: PlaceFeature | null;
  currentUser: UserAccount | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onAuthChange: (user: UserAccount) => void;
}

export const PlaceDetailModal: React.FC<PlaceDetailModalProps> = ({
  place,
  currentUser,
  onClose,
  onRequireAuth,
  onAuthChange,
}) => {
  const [voucher, setVoucher] = useState<VoucherResponse | null>(null);
  const [isGeneratingVoucher, setIsGeneratingVoucher] = useState(false);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [redeemFeedback, setRedeemFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(30 * 60);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [reviewMsg, setReviewMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setVoucher(null);
    setVoucherError(null);
    setRedeemFeedback(null);
    setReviewMsg(null);
    setPlayingVideoId(null);
    setTimeLeft(30 * 60);
    if (place) {
      SilaYoluApiService.getPlaceReviews(place.properties.id).then(setReviews);
    }
  }, [place]);

  useEffect(() => {
    if (!voucher) return;
    const interval = setInterval(() => {
      const diffSec = Math.max(
        0,
        Math.floor((new Date(voucher.expiresAt).getTime() - Date.now()) / 1000)
      );
      setTimeLeft(diffSec);
    }, 1000);
    return () => clearInterval(interval);
  }, [voucher]);

  if (!place) return null;

  const { properties, geometry } = place;
  const [lon, lat] = geometry.coordinates;
  const coverPhoto = properties.photos && properties.photos.length > 0 ? properties.photos[0] : null;

  const handleGenerateVoucher = async () => {
    setVoucherError(null);
    setRedeemFeedback(null);

    let activeUser = currentUser;
    if (!activeUser) {
      onRequireAuth();
      return;
    }

    try {
      setIsGeneratingVoucher(true);
      const res = await SilaYoluApiService.generateVoucher(properties.id);
      setVoucher(res);
    } catch (err: any) {
      setVoucherError(err.message);
    } finally {
      setIsGeneratingVoucher(false);
    }
  };

  const handleMerchantRedeem = async () => {
    if (!voucher) return;
    setRedeemFeedback(null);
    try {
      // Use ephemeral merchant terminal token without overwriting the traveler's active session!
      let overrideToken: string | undefined;
      if (
        !currentUser ||
        !['PARTNER', 'FIELD_AGENT', 'ADMIN'].includes(currentUser.role)
      ) {
        overrideToken = await SilaYoluApiService.fetchEphemeralPartnerToken();
      }
      const res = await SilaYoluApiService.redeemVoucher(voucher.hmacSignature, overrideToken);
      setRedeemFeedback({
        type: 'ok',
        text: res.message,
      });
    } catch (err: any) {
      setRedeemFeedback({
        type: 'err',
        text: err.message,
      });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMsg(null);
    try {
      const res = await SilaYoluApiService.submitPlaceReview(properties.id, {
        authorName: authorName || currentUser?.fullName || 'Sıla Yolu Yolcusu',
        rating,
        comment,
        videoUrl: videoUrl.trim() ? videoUrl.trim() : undefined,
      });
      setReviewMsg({ type: 'ok', text: res.message });
      setComment('');
      setVideoUrl('');
      const updated = await SilaYoluApiService.getPlaceReviews(properties.id);
      setReviews(updated);
    } catch (err: any) {
      setReviewMsg({ type: 'err', text: err.message });
    }
  };

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const activeVideoReview = reviews.find((r) => r.video_id && r.status === 'ACTIVE');
  const cleanWhatsapp = properties.whatsapp ? properties.whatsapp.replace(/[^0-9]/g, '') : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-2xl bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Hero Cover Photo / Header */}
        <div className="relative h-48 sm:h-52 bg-slate-950 shrink-0">
          {coverPhoto && (
            <img
              src={coverPhoto}
              alt={properties.name}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="w-full h-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent" />

          <button
            onClick={onClose}
            className="absolute top-3 right-3 z-20 min-h-[44px] min-w-[44px] rounded-full bg-slate-900/90 text-slate-200 hover:text-white flex items-center justify-center border border-slate-700 transition"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-3.5 left-5 right-14 z-10">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-blue-600 text-white shadow">
                {formatCategory(properties.category)}
              </span>
              <span className="px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-800/90 text-slate-200 border border-slate-700">
                {properties.city ? `${properties.city}, ` : ''}
                {formatCountry(properties.country_code)}
              </span>
              {properties.is_partner && (
                <span className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Anlaşmalı Mola Noktası
                </span>
              )}
            </div>

            <h2 className="text-lg sm:text-2xl font-extrabold text-white leading-snug">
              {properties.name}
            </h2>
            <p className="text-xs text-slate-300 flex items-center gap-1.5 mt-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              {properties.address}
            </p>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Key Info & Direct Contact Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700/70">
              <span className="text-xs text-slate-400 block">Otoyola Uzaklık</span>
              <span className="text-base font-extrabold text-emerald-400">
                {properties.distance_meters !== undefined
                  ? properties.distance_meters < 1000
                    ? `${properties.distance_meters} metre`
                    : `${(properties.distance_meters / 1000).toFixed(1).replace('.', ',')} km`
                  : 'Otoyol Üzerinde'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-800/70 border border-slate-700/70">
              <span className="text-xs text-slate-400 block">Sıla Yolu Avantajı</span>
              <span className="text-base font-extrabold text-blue-400">
                {properties.partner_discount_rate > 0
                  ? `%${properties.partner_discount_rate} İndirim`
                  : 'Doğrulanmış Tesis'}
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
              {properties.phone && (
                <a
                  href={`tel:${properties.phone}`}
                  className="flex-1 min-h-[48px] px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition"
                >
                  <Phone className="w-4 h-4 text-emerald-400" />
                  <span>Telefon</span>
                </a>
              )}
              {cleanWhatsapp && (
                <a
                  href={`https://wa.me/${cleanWhatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 min-h-[48px] px-3 rounded-2xl bg-emerald-700/30 hover:bg-emerald-700/50 border border-emerald-600/50 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5 transition"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-400" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          {/* Verified Facilities */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-blue-400" />
              Tesisteki Doğrulanmış İmkânlar
            </h4>
            <div className="flex flex-wrap gap-2">
              {properties.facilities.is_halal_certified && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-950/70 text-emerald-200 border border-emerald-800/70">
                  🥩 Helal Sertifikalı Mutfak
                </span>
              )}
              {properties.facilities.has_prayer_room && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-teal-950/70 text-teal-200 border border-teal-800/70">
                  🕌 Mescit / İbadet Alanı
                </span>
              )}
              {properties.facilities.has_ablution_male && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-950/70 text-blue-200 border border-blue-800/70">
                  🚹 Erkek Abdesthane
                </span>
              )}
              {properties.facilities.has_ablution_female && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-950/70 text-blue-200 border border-blue-800/70">
                  🚺 Kadın Abdesthane
                </span>
              )}
              {properties.facilities.speaks_turkish && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-950/70 text-red-200 border border-red-800/70">
                  🇹🇷 Türkçe Bilen Çalışanlar
                </span>
              )}
              {properties.facilities.has_family_hall && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-950/70 text-purple-200 border border-purple-800/70">
                  👨‍👩‍👧‍👦 Aile Salonu
                </span>
              )}
              {properties.facilities.has_secure_parking && (
                <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-slate-200 border border-slate-700">
                  🅿️ 7/24 Kameralı Güvenli Otopark
                </span>
              )}
              {(properties.category === 'EV_CHARGING' || properties.facilities.has_ev_charging) && (
                <>
                  <span className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-lime-500/20 text-lime-200 border border-lime-500/40">
                    ⚡ {properties.facilities.ev_max_kw || 150} kW DC Hızlı Şarj
                  </span>
                  {properties.facilities.ev_connector && (
                    <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-950/70 text-emerald-200 border border-emerald-700/70">
                      🔌 {String(properties.facilities.ev_connector)}
                    </span>
                  )}
                  {properties.facilities.ev_plug_count && (
                    <span className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 text-lime-300 border border-slate-700">
                      🔋 {String(properties.facilities.ev_plug_count)} Şarj Ünitesi
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* External Navigation Handoff */}
          <div>
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Navigation className="w-4 h-4 text-blue-400" />
              Yol Tarifi Başlat
            </h4>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() =>
                  window.open(
                    `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
                    '_blank'
                  )
                }
                className="min-h-[46px] flex items-center justify-center gap-1 px-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 whitespace-nowrap transition"
              >
                <span>Google Maps</span>
                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
              </button>
              <button
                onClick={() => window.open(`https://maps.apple.com/?daddr=${lat},${lon}`, '_blank')}
                className="min-h-[46px] flex items-center justify-center gap-1 px-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 whitespace-nowrap transition"
              >
                <span>Apple Harita</span>
                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
              </button>
              <button
                onClick={() =>
                  window.open(`https://waze.com/ul?ll=${lat},${lon}&navigate=yes`, '_blank')
                }
                className="min-h-[46px] flex items-center justify-center gap-1 px-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 whitespace-nowrap transition"
              >
                <span>Waze</span>
                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          {/* Discount Coupon Card */}
          {properties.is_partner && properties.partner_discount_rate > 0 && (
            <div className="p-4 rounded-2xl bg-gradient-to-b from-blue-950/45 to-slate-900 border border-blue-800/50 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-emerald-400" />
                    Sıla Yolu Anlaşmalı İndirim Kuponu
                  </h4>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {properties.partner_discount_terms ||
                      `Kasada karekodu göstererek %${properties.partner_discount_rate} indirimden yararlanabilirsiniz.`}
                  </p>
                </div>

                {!voucher && (
                  <button
                    onClick={handleGenerateVoucher}
                    disabled={isGeneratingVoucher}
                    className="min-h-[46px] px-4 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition shrink-0"
                  >
                    {isGeneratingVoucher
                      ? 'Hazırlanıyor...'
                      : currentUser
                      ? 'İndirim Kuponu Oluştur'
                      : 'Giriş Yap & Kupon Al'}
                  </button>
                )}
              </div>

              {voucherError && (
                <div className="p-3 rounded-xl bg-red-500/20 text-red-200 border border-red-500/40 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{voucherError}</span>
                </div>
              )}

              {voucher && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-950/80 p-4 rounded-2xl border border-emerald-500/30">
                    <div className="bg-white p-2.5 rounded-xl shadow-md shrink-0">
                      <QRCodeSVG value={voucher.qrPayload} size={116} level="M" />
                    </div>

                    <div className="space-y-2 text-center sm:text-left flex-1 min-w-0">
                      <div className="flex items-center justify-center sm:justify-start gap-1.5 text-amber-400 font-mono text-sm font-extrabold">
                        <Clock className="w-4 h-4" />
                        <span>Geçerlilik Süresi: {formatCountdown(timeLeft)}</span>
                      </div>
                      <p className="text-xs text-slate-200">
                        <strong>Kupon Kodu:</strong>{' '}
                        <span className="font-mono text-emerald-400 font-bold">
                          {voucher.voucherCode}
                        </span>
                      </p>
                      <p className="text-xs text-slate-400">
                        30 dakika geçerli, tek kullanımlık güvenli karekod.
                      </p>

                      <button
                        onClick={handleMerchantRedeem}
                        className="min-h-[44px] inline-flex items-center gap-2 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition"
                      >
                        <ScanLine className="w-4 h-4" />
                        <span>İşletme Kasasında Doğrula</span>
                      </button>
                    </div>
                  </div>

                  {redeemFeedback && (
                    <div
                      className={`p-3 rounded-xl text-xs font-semibold border ${
                        redeemFeedback.type === 'ok'
                          ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                          : 'bg-red-500/20 text-red-200 border-red-500/40'
                      }`}
                    >
                      {redeemFeedback.text}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Video Guide (Click-to-Play prevents Chromium iframe bleed) & Reviews */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Yolcu Deneyimleri ve Video Tanıtım ({reviews.length})
            </h4>

            {activeVideoReview && activeVideoReview.video_id && (
              <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950">
                {playingVideoId === activeVideoReview.video_id ? (
                  <div className="aspect-video w-full">
                    <iframe
                      className="w-full h-full border-0"
                      src={`https://www.youtube-nocookie.com/embed/${activeVideoReview.video_id}?autoplay=1`}
                      title="Tesis Video İncelemesi"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPlayingVideoId(activeVideoReview.video_id)}
                    className="relative aspect-video w-full group block text-left"
                  >
                    <img
                      src={`https://img.youtube.com/vi/${activeVideoReview.video_id}/hqdefault.jpg`}
                      alt="Video İnceleme Önizlemesi"
                      className="w-full h-full object-cover opacity-80 group-hover:opacity-95 transition"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent flex flex-col items-center justify-center">
                      <div className="w-14 h-14 rounded-full bg-red-600 group-hover:scale-110 text-white flex items-center justify-center shadow-xl transition">
                        <Play className="w-6 h-6 fill-white ml-0.5" />
                      </div>
                      <span className="mt-2 text-xs font-bold text-white bg-slate-900/85 px-3 py-1 rounded-full border border-slate-700">
                        Yolcu Video İncelemesini İzle
                      </span>
                    </div>
                  </button>
                )}
              </div>
            )}

            {reviews.length > 0 && (
              <div className="space-y-2">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 text-xs"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-white">{rev.author_name}</span>
                      <span className="flex items-center gap-1 text-amber-400 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        {rev.rating || 5} / 5
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Submit Review Form */}
            <form
              onSubmit={handleSubmitReview}
              className="p-4 rounded-2xl bg-slate-800/40 border border-slate-800 space-y-3 text-xs"
            >
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4 text-blue-400" />
                <span>Tesis Hakkında Yorum veya Video Paylaşın</span>
              </div>

              {reviewMsg && (
                <div
                  className={`p-3 rounded-xl font-semibold ${
                    reviewMsg.type === 'ok'
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                      : 'bg-red-500/20 text-red-200 border border-red-500/30'
                  }`}
                >
                  {reviewMsg.text}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Adınız Soyadınız (İsteğe bağlı)"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3.5 text-white"
                />
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3.5 text-white"
                >
                  <option value={5}>5 Yıldız — Çok Memnun Kaldım</option>
                  <option value={4}>4 Yıldız — İyi</option>
                  <option value={3}>3 Yıldız — Orta</option>
                  <option value={2}>2 Yıldız — Geliştirilmeli</option>
                  <option value={1}>1 Yıldız — Memnun Kalmadım</option>
                </select>
              </div>
              <textarea
                required
                minLength={5}
                rows={2}
                placeholder="Temizlik, yemek kalitesi, mescit ve otopark durumu hakkındaki gözlemleriniz..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-white"
              />
              <input
                type="url"
                placeholder="Varsa YouTube Video Bağlantısı (Yönetici onayından sonra yayınlanır)"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                className="w-full min-h-[44px] bg-slate-900 border border-slate-700 rounded-xl px-3.5 text-white"
              />
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold transition"
              >
                Değerlendirmeyi Gönder
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
