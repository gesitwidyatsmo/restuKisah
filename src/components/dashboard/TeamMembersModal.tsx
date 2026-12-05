'use client';

import { useEffect, useState } from 'react';
import type { MemberRole } from '@/types/database';
import { useDashboard } from './DashboardContext';
import { ROLE_DISPLAY_LABELS } from '@/lib/checklist-presets';
import { confirmWeddingAction, showWeddingToast } from '@/lib/wedding-swal';
import { ShieldCheck, Trash2, UserPlus, Users, X } from 'lucide-react';

const INVITABLE_ROLES: Array<{ value: MemberRole; label: string; desc: string }> = [
  {
    value: 'partner',
    label: 'Pasangan (Partner)',
    desc: 'Akses penuh merencanakan checklist, KUA, budget, undangan, dan tamu.',
  },
  {
    value: 'organizer',
    label: 'Wedding Organizer (WO)',
    desc: 'Mengelola checklist, rundown, vendor/budget, dan koordinasi tamu.',
  },
  {
    value: 'collaborator',
    label: 'Keluarga / PIC',
    desc: 'Membantu tugas persiapan, logistik, dan pemantauan jadwal.',
  },
  {
    value: 'receptionist',
    label: 'Penerima Tamu',
    desc: 'Fokus scan QR check-in di meja tamu tanpa akses data finansial/edit checklist.',
  },
];

export function TeamMembersModal() {
  const {
    isTeamModalOpen,
    closeTeamModal,
    weddingMembers,
    activeRole,
    userProfile,
    inviteWeddingMember,
    updateWeddingMemberRole,
    removeWeddingMember,
  } = useDashboard();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<MemberRole>('partner');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isOwner = activeRole === 'owner';

  useEffect(() => {
    if (!isTeamModalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        closeTeamModal();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isTeamModalOpen, isSubmitting, closeTeamModal]);

  if (!isTeamModalOpen) return null;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner || !email.trim() || isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);
    const res = await inviteWeddingMember(email.trim(), role);
    setIsSubmitting(false);

    if (!res.success) {
      setFormError(res.error || 'Gagal mengundang anggota.');
      return;
    }

    setEmail('');
    void showWeddingToast({
      title: 'Anggota Tim Ditambahkan!',
      text: `Akses ${ROLE_DISPLAY_LABELS[role]} berhasil diberikan.`,
    });
  };

  const handleRoleChange = async (userId: string, fullName: string, nextRole: MemberRole) => {
    if (!isOwner) return;
    const ok = await updateWeddingMemberRole(userId, nextRole);
    if (ok) {
      void showWeddingToast({
        title: 'Peran Diperbarui',
        text: `${fullName} kini menjadi ${ROLE_DISPLAY_LABELS[nextRole]}.`,
      });
    }
  };

  const handleRemove = async (userId: string, fullName: string) => {
    if (!isOwner) return;
    const confirmed = await confirmWeddingAction({
      title: 'Hapus Anggota Tim?',
      text: `${fullName} akan kehilangan akses ke proyek pernikahan ini.`,
      confirmText: 'Ya, Hapus Akses',
      variant: 'danger',
    });
    if (!confirmed) return;

    const ok = await removeWeddingMember(userId);
    if (ok) {
      void showWeddingToast({
        title: 'Akses Anggota Dihapus',
        text: fullName,
        icon: 'info',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => {
        if (!isSubmitting) closeTeamModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white border-3 border-[#1C1917] rounded-3xl p-5 sm:p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-hard-xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-100 border border-[#1C1917] text-[11px] font-bold text-purple-900 mb-1.5">
              <Users className="w-3.5 h-3.5" />
              <span>Kolaborasi Pasangan, WO &amp; Panitia</span>
            </div>
            <h3
              id="team-modal-title"
              className="font-serif text-lg sm:text-xl font-bold text-[#1C1917]"
            >
              Tim &amp; Penanggung Jawab Proyek
            </h3>
            <p className="text-xs text-stone-600 mt-0.5">
              Anggota tim yang bergabung otomatis muncul di pilihan PIC tugas checklist.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={closeTeamModal}
            aria-label="Tutup modal tim"
            className="p-2 rounded-xl border border-[#1C1917] bg-stone-100 hover:bg-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Daftar Anggota Aktif */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-stone-700 uppercase">
            Anggota Aktif ({weddingMembers.length})
          </div>
          <div className="space-y-2">
            {weddingMembers.map((member) => {
              const isSelf = member.user_id === userProfile.id;
              const isMemberOwner = member.role === 'owner';

              return (
                <div
                  key={member.user_id}
                  className="p-3 rounded-2xl border-2 border-[#1C1917] bg-[#FAF8F5] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-rose-200 border border-[#1C1917] flex items-center justify-center font-serif font-bold text-sm text-[#1C1917] shrink-0">
                      {member.full_name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-xs sm:text-sm text-[#1C1917] truncate">
                        {member.full_name}{' '}
                        {isSelf && (
                          <span className="text-[10px] font-bold text-rose-700">(Anda)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-600">
                        {ROLE_DISPLAY_LABELS[member.role] ?? member.role}
                      </div>
                    </div>
                  </div>

                  {isOwner && !isMemberOwner ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Ubah peran ${member.full_name}`}
                        value={member.role}
                        onChange={(e) =>
                          void handleRoleChange(
                            member.user_id,
                            member.full_name,
                            e.target.value as MemberRole
                          )
                        }
                        className="px-2.5 py-1.5 text-xs font-bold border border-[#1C1917] rounded-xl bg-white"
                      >
                        {INVITABLE_ROLES.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleRemove(member.user_id, member.full_name)}
                        title="Hapus anggota"
                        aria-label={`Hapus ${member.full_name}`}
                        className="p-2 rounded-xl border border-[#1C1917] bg-white hover:bg-rose-100 text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-[#1C1917] text-[#1C1917] self-start sm:self-auto">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      {ROLE_DISPLAY_LABELS[member.role] ?? member.role}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Form Undang Anggota Baru (Khusus Owner) */}
        {isOwner ? (
          <form
            onSubmit={(e) => void handleInvite(e)}
            className="p-4 rounded-2xl border-2 border-[#1C1917] bg-white space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[#1C1917] uppercase">
              <UserPlus className="w-4 h-4 text-rose-600" />
              <span>Undang Rekan via Email Akun RestuKisah</span>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-400 text-xs font-semibold text-rose-900">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="invite-member-email"
                  className="block text-[11px] font-bold text-stone-700 uppercase mb-1"
                >
                  Email Terdaftar
                </label>
                <input
                  id="invite-member-email"
                  type="email"
                  required
                  placeholder="pasangan@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs border-2 border-[#1C1917] rounded-xl focus:outline-none min-h-[42px]"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-member-role"
                  className="block text-[11px] font-bold text-stone-700 uppercase mb-1"
                >
                  Peran Akses
                </label>
                <select
                  id="invite-member-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as MemberRole)}
                  className="w-full px-3 py-2 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-white focus:outline-none min-h-[42px]"
                >
                  {INVITABLE_ROLES.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="text-[11px] text-stone-600">
              {INVITABLE_ROLES.find((r) => r.value === role)?.desc}
            </p>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting || !email.trim()}
                className="px-4 py-2.5 text-xs font-bold border-2 border-[#1C1917] rounded-xl bg-rose-400 text-[#1C1917] shadow-hard-sm btn-pressable min-h-[42px] disabled:opacity-60"
              >
                {isSubmitting ? 'Mengundang...' : 'Tambahkan ke Tim'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-3 rounded-xl border border-stone-300 bg-stone-50 text-xs text-stone-600">
            Hanya pemilik proyek utama (<strong>Owner</strong>) yang dapat menambah atau mengubah anggota tim.
          </div>
        )}
      </div>
    </div>
  );
}
