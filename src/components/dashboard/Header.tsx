'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  CheckSquare,
  FileText,
  LogOut,
  Menu,
  User,
  Wallet,
} from 'lucide-react';
import { useDashboard } from './DashboardContext';
import { getWeddingCountdownParts } from '@/lib/wedding-data-service';
import { getChecklistDeadlineInfo, ROLE_DISPLAY_LABELS } from '@/lib/checklist-presets';
import { getAdminDeadlineInfo } from '@/lib/admin-kua-presets';
import { logoutAction } from '@/app/actions/auth';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onToggleMobileMenu?: () => void;
}

interface HeaderNotification {
  id: string;
  module: 'checklist' | 'administrasi' | 'budget';
  title: string;
  detail: string;
  urgency: 'overdue' | 'soon';
  href: string;
}

export default function Header({
  title = 'Dashboard Ringkasan',
  subtitle = 'Selamat datang! Pantau persiapan pernikahan Anda di sini.',
  onToggleMobileMenu,
}: HeaderProps) {
  const {
    toggleMobileNav,
    wedding,
    userProfile,
    activeRole,
    canAccessFinance,
    checklists,
    adminDocuments,
    budgetItems,
  } = useDashboard();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const handleToggle = onToggleMobileMenu || toggleMobileNav;
  const countdown = getWeddingCountdownParts(wedding.wedding_date);

  const countdownLabel = countdown.isToday
    ? 'Hari-H Hari Ini!'
    : countdown.isPast
      ? 'Acara Selesai'
      : `${countdown.days} Hari Menuju Hari-H`;

  const notifications = useMemo<HeaderNotification[]>(() => {
    const items: HeaderNotification[] = [];

    for (const task of checklists) {
      const info = getChecklistDeadlineInfo(task.deadline, task.status);
      if (info && (info.isOverdue || info.isDueSoon)) {
        items.push({
          id: `chk-${task.id}`,
          module: 'checklist',
          title: task.title,
          detail: info.isOverdue
            ? `Checklist terlewat (${info.formattedShort})`
            : info.daysRemaining === 0
              ? 'Checklist jatuh tempo hari ini'
              : `Checklist ${info.daysRemaining} hari lagi (${info.formattedShort})`,
          urgency: info.isOverdue ? 'overdue' : 'soon',
          href: '/dashboard/checklist',
        });
      }
    }

    for (const doc of adminDocuments) {
      if (doc.status === 'not_applicable' || doc.status === 'completed') continue;
      const info = getAdminDeadlineInfo(doc.due_date, doc.status);
      if (info && (info.urgencyTone === 'overdue' || info.urgencyTone === 'soon')) {
        items.push({
          id: `doc-${doc.id}`,
          module: 'administrasi',
          title: doc.document_name,
          detail: `Berkas ${info.urgencyLabel ?? info.formattedDate}`,
          urgency: info.urgencyTone,
          href: '/dashboard/administrasi',
        });
      }
    }

    if (canAccessFinance) {
      for (const b of budgetItems) {
        for (const ms of b.milestones ?? []) {
          if (ms.is_paid || !ms.due_date) continue;
          const info = getChecklistDeadlineInfo(ms.due_date, 'todo');
          if (info && (info.isOverdue || info.isDueSoon)) {
            items.push({
              id: `ms-${ms.id}`,
              module: 'budget',
              title: `${b.item_name} — ${ms.milestone_title}`,
              detail: info.isOverdue
                ? `Tagihan terlewat (${info.formattedShort})`
                : `Jatuh tempo ${info.daysRemaining === 0 ? 'hari ini' : `${info.daysRemaining} hari lagi`}`,
              urgency: info.isOverdue ? 'overdue' : 'soon',
              href: '/dashboard/budget',
            });
          }
        }
      }
    }

    return items.sort((a, b) => {
      if (a.urgency !== b.urgency) return a.urgency === 'overdue' ? -1 : 1;
      return a.title.localeCompare(b.title, 'id');
    });
  }, [checklists, adminDocuments, budgetItems, canAccessFinance]);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [notifOpen]);

  const overdueCount = notifications.filter((n) => n.urgency === 'overdue').length;

  return (
    <header className="bg-white border-b-2 border-[#1C1917] px-4 sm:px-6 py-3.5 sm:py-4 flex flex-row items-center justify-between gap-3 sticky top-0 z-20 print:hidden">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={handleToggle}
          className="lg:hidden p-2 rounded-xl border-2 border-[#1C1917] bg-[#FAF8F5] shadow-hard-sm btn-pressable shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label="Buka menu navigasi"
        >
          <Menu className="w-5 h-5 text-[#1C1917]" />
        </button>

        <div className="min-w-0">
          <h1 className="font-serif text-lg sm:text-2xl font-bold text-[#1C1917] truncate">
            {title}
          </h1>
          <p className="hidden sm:block text-xs text-stone-600 mt-0.5 truncate">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 border-2 border-[#1C1917] shadow-hard-sm text-xs font-bold text-amber-900">
          <Calendar className="w-3.5 h-3.5 text-amber-700" />
          <span>{countdownLabel}</span>
        </div>

        <div ref={notifRef} className="relative">
          <button
            type="button"
            title="Pusat Pengingat"
            aria-label={`Notifikasi (${notifications.length} pengingat)`}
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((prev) => !prev)}
            className={`relative w-10 h-10 rounded-xl border-2 border-[#1C1917] shadow-hard-sm flex items-center justify-center btn-pressable shrink-0 ${
              notifOpen ? 'bg-rose-200' : 'bg-white'
            }`}
          >
            <Bell className="w-4 h-4 text-[#1C1917]" />
            {notifications.length > 0 && (
              <span
                className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full border border-[#1C1917] text-[10px] font-bold flex items-center justify-center ${
                  overdueCount > 0
                    ? 'bg-rose-500 text-white'
                    : 'bg-amber-300 text-[#1C1917]'
                }`}
              >
                {notifications.length > 9 ? '9+' : notifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border-2 border-[#1C1917] rounded-2xl shadow-hard-lg z-40 overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF8F5] border-b-2 border-[#1C1917] flex items-center justify-between">
                <div>
                  <h2 className="font-serif text-sm font-bold text-[#1C1917]">
                    Pusat Pengingat Jadwal
                  </h2>
                  <p className="text-[11px] text-stone-600">
                    {notifications.length > 0
                      ? `${notifications.length} item butuh perhatian (≤ 7 hari / terlewat)`
                      : 'Semua jadwal persiapan terpantau aman'}
                  </p>
                </div>
                {overdueCount > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-200 border border-[#1C1917] text-rose-950">
                    {overdueCount} Terlewat
                  </span>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-stone-200">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                    <p className="text-xs font-semibold text-stone-700">
                      Tidak ada tugas, berkas KUA, atau tagihan mendesak dalam 7 hari ke depan.
                    </p>
                  </div>
                ) : (
                  notifications.map((item) => {
                    const Icon =
                      item.module === 'checklist'
                        ? CheckSquare
                        : item.module === 'administrasi'
                          ? FileText
                          : Wallet;
                    const badgeBg =
                      item.module === 'checklist'
                        ? 'bg-emerald-200'
                        : item.module === 'administrasi'
                          ? 'bg-blue-200'
                          : 'bg-amber-200';

                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={() => setNotifOpen(false)}
                        className="flex items-start gap-3 px-4 py-3 hover:bg-stone-50 transition-colors"
                      >
                        <div
                          className={`w-8 h-8 rounded-lg border border-[#1C1917] ${badgeBg} flex items-center justify-center shrink-0 mt-0.5`}
                        >
                          <Icon className="w-4 h-4 text-[#1C1917]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#1C1917] line-clamp-1">
                            {item.title}
                          </div>
                          <div
                            className={`text-[11px] font-semibold mt-0.5 flex items-center gap-1 ${
                              item.urgency === 'overdue' ? 'text-rose-700' : 'text-amber-800'
                            }`}
                          >
                            {item.urgency === 'overdue' && (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            )}
                            <span>{item.detail}</span>
                          </div>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-xl bg-[#FAF8F5] border-2 border-[#1C1917] shadow-hard-sm">
          <div className="w-7 h-7 rounded-lg bg-rose-400 border border-[#1C1917] flex items-center justify-center shrink-0">
            <User className="w-4 h-4 text-[#1C1917]" />
          </div>
          <div className="hidden md:block text-left max-w-[140px]">
            <span className="block text-xs font-bold text-[#1C1917] leading-none truncate">
              {userProfile.full_name}
            </span>
            <span className="text-[10px] font-medium text-stone-500">
              {ROLE_DISPLAY_LABELS[activeRole] ?? activeRole}
            </span>
          </div>
        </div>

        <form action={logoutAction}>
          <button
            type="submit"
            title="Keluar Akun"
            aria-label="Keluar Akun"
            className="h-10 px-2.5 sm:px-3 rounded-xl bg-white hover:bg-rose-100 border-2 border-[#1C1917] shadow-hard-sm flex items-center justify-center gap-1.5 text-xs font-bold text-[#1C1917] btn-pressable shrink-0"
          >
            <LogOut className="w-4 h-4 text-rose-700" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </form>
      </div>
    </header>
  );
}
