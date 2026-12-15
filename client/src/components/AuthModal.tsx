import React, { useState } from 'react';
import {
  X,
  UserCheck,
  LogIn,
  UserPlus,
  ShieldAlert,
  LogOut,
  Trash2,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { SilaYoluApiService } from '../services/api';
import { UserAccount, UserRole } from '../types';
import { formatRole } from '../utils/labels';

interface AuthModalProps {
  isOpen: boolean;
  currentUser: UserAccount | null;
  onClose: () => void;
  onAuthChange: (user: UserAccount | null) => void;
}

const DEMO_ROLES: { label: string; role: UserRole; desc: string }[] = [
  {
    label: 'Yolcu Hesabı',
    role: 'TRAVELER',
    desc: 'İndirim kuponu alma ve tesis değerlendirme',
  },
  {
    label: 'Saha Temsilcisi',
    role: 'FIELD_AGENT',
    desc: 'Güzergâh üzerindeki yeni mola noktalarını kaydetme',
  },
  {
    label: 'Anlaşmalı İşletme Kasası',
    role: 'PARTNER',
    desc: 'Müşteri karekod kuponlarını kasada doğrulama',
  },
  {
    label: 'Sistem Yöneticisi',
    role: 'ADMIN',
    desc: 'Yeni eklenen tesis ve video incelemelerini onaylama',
  },
];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onAuthChange,
}) => {
  const [tab, setTab] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await SilaYoluApiService.login(email, password);
      onAuthChange(res.user);
      setStatusMsg({ type: 'ok', text: `Hoş geldiniz, ${res.user.fullName || res.user.email}!` });
      setTimeout(() => onClose(), 700);
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleDemoRoleSwitch = async (role: UserRole) => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await SilaYoluApiService.devQuickLogin(role);
      onAuthChange(res.user);
      setStatusMsg({ type: 'ok', text: `${formatRole(res.user.role)} oturumu açıldı.` });
      setTimeout(() => onClose(), 600);
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await SilaYoluApiService.register({ email, password, fullName });
      onAuthChange(res.user);
      setStatusMsg({ type: 'ok', text: 'Yolcu hesabınız başarıyla oluşturuldu!' });
      setTimeout(() => onClose(), 800);
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    await SilaYoluApiService.logout();
    onAuthChange(null);
    setConfirmDelete(false);
    setLoading(false);
    setStatusMsg({ type: 'ok', text: 'Oturumunuz güvenli şekilde kapatıldı.' });
  };

  const handleGdprDeleteConfirmed = async () => {
    if (
      currentUser &&
      ['yolcu@silayolu.com', 'saha@silayolu.com', 'isletme@silayolu.com', 'admin@silayolu.com'].includes(
        currentUser.email
      )
    ) {
      setStatusMsg({
        type: 'err',
        text: 'Sunum hesaplarının korunması için lütfen önce "Yeni Kayıt" sekmesinden kendi hesabınızı oluşturup silme işlemini o hesapta deneyin.',
      });
      setConfirmDelete(false);
      return;
    }

    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await SilaYoluApiService.deleteAccountGdpr();
      onAuthChange(null);
      setConfirmDelete(false);
      setStatusMsg({
        type: 'ok',
        text: res.message,
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-md bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-4 pr-10">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white">Kullanıcı Hesabı</h3>
            <span className="text-xs text-slate-400">
              İndirim kuponları ve değerlendirmeler için giriş yapın
            </span>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`p-3.5 rounded-2xl mb-4 text-xs font-semibold flex items-start gap-2 leading-relaxed ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                : 'bg-red-500/20 text-red-200 border border-red-500/40'
            }`}
          >
            {statusMsg.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {currentUser ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">Açık Oturum</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-600 text-white">
                  {formatRole(currentUser.role)}
                </span>
              </div>
              <p className="text-sm font-bold text-white">
                {currentUser.fullName || 'Sıla Yolu Kullanıcısı'}
              </p>
              <p className="text-xs text-slate-400">{currentUser.email}</p>
            </div>

            {!confirmDelete ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={handleLogout}
                  disabled={loading}
                  className="min-h-[46px] px-3 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center justify-center gap-1.5 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Çıkış Yap</span>
                </button>
                <button
                  onClick={() => setConfirmDelete(true)}
                  disabled={loading}
                  className="min-h-[46px] px-3 rounded-xl text-xs font-bold bg-red-950/70 hover:bg-red-900/80 text-red-200 border border-red-800/70 flex items-center justify-center gap-1.5 transition"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hesabımı Sil</span>
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-red-950/40 border border-red-700/60 space-y-3">
                <p className="text-xs text-red-200 font-semibold leading-relaxed">
                  Hesabınızı ve tüm kişisel verilerinizi KVKK / GDPR kapsamında kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleGdprDeleteConfirmed}
                    disabled={loading}
                    className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold transition"
                  >
                    Evet, Kalıcı Olarak Sil
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition"
                  >
                    Vazgeç
                  </button>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-800">
              <span className="text-xs font-bold text-slate-300 block mb-2">
                Sunum &amp; Demo Rol Geçişi
              </span>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ROLES.map((item) => (
                  <button
                    key={item.role}
                    onClick={() => handleDemoRoleSwitch(item.role)}
                    className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-800 mb-4">
              <button
                onClick={() => setTab('LOGIN')}
                className={`min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  tab === 'LOGIN' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <LogIn className="w-4 h-4" /> Giriş Yap
              </button>
              <button
                onClick={() => setTab('REGISTER')}
                className={`min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  tab === 'REGISTER' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <UserPlus className="w-4 h-4" /> Ücretsiz Kayıt Ol
              </button>
            </div>

            {tab === 'LOGIN' ? (
              <div className="space-y-4">
                <form onSubmit={handleLogin} className="space-y-3 text-xs">
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">E-Posta Adresi</label>
                    <input
                      type="email"
                      required
                      placeholder="ornek@eposta.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-300 block mb-1">Parola</label>
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="min-h-[46px] w-full rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold transition"
                  >
                    {loading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-800">
                  <span className="text-xs font-bold text-slate-300 block mb-2">
                    Hızlı Demo Girişi (Sunum İçin)
                  </span>
                  <div className="space-y-2">
                    {DEMO_ROLES.map((acc) => (
                      <button
                        key={acc.role}
                        type="button"
                        onClick={() => handleDemoRoleSwitch(acc.role)}
                        className="min-h-[48px] w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-left transition"
                      >
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            <UserCheck className="w-4 h-4 text-emerald-400" />
                            {acc.label}
                          </div>
                          <div className="text-[11px] text-slate-400">{acc.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Adınız Soyadınız</label>
                  <input
                    type="text"
                    required
                    placeholder="Örn: Ahmet Yılmaz"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">E-Posta Adresi</label>
                  <input
                    type="email"
                    required
                    placeholder="ahmet@eposta.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">
                    Parola (En az 8 karakter)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="En az 8 karakterli parola"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[46px] w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold transition"
                >
                  {loading ? 'Hesap Oluşturuluyor...' : 'Yolcu Hesabı Oluştur'}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};
