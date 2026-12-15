import React, { useEffect, useState } from 'react';
import {
  X,
  ShieldCheck,
  Check,
  XCircle,
  Video,
  Building2,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { SilaYoluApiService } from '../services/api';
import { PlaceFeature, ReviewItem, UserAccount } from '../types';
import { formatCategory, formatCountry } from '../utils/labels';

interface AdminModerationModalProps {
  isOpen: boolean;
  currentUser: UserAccount | null;
  onClose: () => void;
  onModerationComplete: () => void;
  onSwitchToAdmin: () => Promise<void>;
}

export const AdminModerationModal: React.FC<AdminModerationModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onModerationComplete,
  onSwitchToAdmin,
}) => {
  const [pendingPlaces, setPendingPlaces] = useState<PlaceFeature[]>([]);
  const [pendingReviews, setPendingReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadQueues = async () => {
    if (!currentUser || currentUser.role !== 'ADMIN') return;
    setLoading(true);
    try {
      const [places, reviews] = await Promise.all([
        SilaYoluApiService.getPendingPlaces(),
        SilaYoluApiService.getPendingReviews(),
      ]);
      setPendingPlaces(places);
      setPendingReviews(reviews);
    } catch (err: any) {
      setFeedback(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && currentUser?.role === 'ADMIN') {
      loadQueues();
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handlePlaceAction = async (id: string, action: 'APPROVE' | 'REJECT') => {
    try {
      await SilaYoluApiService.verifyPlace(id, action);
      setFeedback(
        action === 'APPROVE'
          ? 'Tesis onaylandı ve güzergâh haritasında yayına alındı!'
          : 'Tesis başvurusu reddedildi.'
      );
      await loadQueues();
      onModerationComplete();
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleReviewAction = async (id: string, action: 'APPROVE' | 'REJECT') => {
    try {
      await SilaYoluApiService.moderateReview(
        id,
        action,
        action === 'REJECT' ? 'Yayın ilkelerine uygun bulunmadı' : undefined
      );
      setFeedback(
        action === 'APPROVE'
          ? 'Yolcu video incelemesi onaylandı ve tesis sayfasında yayınlandı!'
          : 'Video incelemesi reddedildi.'
      );
      await loadQueues();
      onModerationComplete();
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-2xl bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-between pr-12 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-600/20 text-purple-400 border border-purple-500/30 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">Yönetim ve Onay Merkezi</h3>
              <span className="text-xs text-slate-400">
                Saha ekibi kayıtları ve yolcu video incelemeleri onay ekranı
              </span>
            </div>
          </div>

          {currentUser?.role === 'ADMIN' && (
            <button
              onClick={loadQueues}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center"
              title="Listeyi Yenile"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>

        {feedback && (
          <div className="p-3.5 rounded-2xl mb-4 text-xs font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-500/40">
            {feedback}
          </div>
        )}

        {currentUser?.role !== 'ADMIN' ? (
          <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700 text-center space-y-3">
            <p className="text-xs text-slate-200 leading-relaxed">
              Bu ekran yalnızca yetkili <strong>Sistem Yöneticisi</strong> hesabına açıktır.
            </p>
            <button
              onClick={onSwitchToAdmin}
              className="min-h-[46px] px-5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold transition"
            >
              Yönetici Hesabına Geç
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Pending Places */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-blue-400" />
                Onay Bekleyen Yeni Tesisler ({pendingPlaces.length})
              </h4>
              {pendingPlaces.length === 0 ? (
                <p className="text-xs text-slate-400 bg-slate-800/40 p-3.5 rounded-2xl border border-slate-800">
                  Şu anda onay bekleyen yeni tesis başvurusu bulunmuyor.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {pendingPlaces.map((p) => (
                    <div
                      key={p.properties.id}
                      className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-500/30">
                            Onay Bekliyor
                          </span>
                          <span className="text-xs font-semibold text-blue-300">
                            {formatCategory(p.properties.category)}
                          </span>
                        </div>
                        <h5 className="text-sm font-bold text-white mt-1">{p.properties.name}</h5>
                        <p className="text-xs text-slate-400 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {p.properties.city}, {formatCountry(p.properties.country_code)} — %
                          {p.properties.partner_discount_rate} İndirim
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handlePlaceAction(p.properties.id, 'APPROVE')}
                          className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" /> Onayla
                        </button>
                        <button
                          onClick={() => handlePlaceAction(p.properties.id, 'REJECT')}
                          className="min-h-[44px] px-4 rounded-xl bg-red-600/85 hover:bg-red-600 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <XCircle className="w-4 h-4" /> Reddet
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending Video Reviews */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5 flex items-center gap-1.5">
                <Video className="w-4 h-4 text-red-400" />
                Onay Bekleyen Yolcu İncelemeleri ({pendingReviews.length})
              </h4>
              {pendingReviews.length === 0 ? (
                <p className="text-xs text-slate-400 bg-slate-800/40 p-3.5 rounded-2xl border border-slate-800">
                  Onay bekleyen yeni yorum veya video incelemesi bulunmuyor.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {pendingReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-500/30">
                            {rev.video_id ? 'YouTube Video İncelemesi' : 'Yolcu Yorumu'}
                          </span>
                          {rev.place_name && (
                            <span className="text-xs text-slate-400">{rev.place_name}</span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-white mt-1">
                          {rev.author_name} ({rev.rating || 5} / 5)
                        </p>
                        <p className="text-xs text-slate-300 mt-0.5">{rev.comment}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleReviewAction(rev.id, 'APPROVE')}
                          className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" /> Yayınla
                        </button>
                        <button
                          onClick={() => handleReviewAction(rev.id, 'REJECT')}
                          className="min-h-[44px] px-4 rounded-xl bg-red-600/85 hover:bg-red-600 text-white text-xs font-bold flex items-center gap-1.5"
                        >
                          <XCircle className="w-4 h-4" /> Reddet
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
