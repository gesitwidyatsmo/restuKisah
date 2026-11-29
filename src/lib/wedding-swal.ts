'use client';

import Swal, { type SweetAlertIcon } from 'sweetalert2';

const baseModal = Swal.mixin({
  buttonsStyling: false,
  customClass: {
    container: 'rk-swal-backdrop',
    popup: 'rk-swal-popup',
    title: 'rk-swal-title',
    htmlContainer: 'rk-swal-html',
    actions: 'rk-swal-actions',
    confirmButton: 'rk-swal-confirm',
    cancelButton: 'rk-swal-cancel',
  },
});

const baseToast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2600,
  timerProgressBar: true,
  customClass: {
    popup: 'rk-swal-toast',
    title: 'rk-swal-toast-title',
    htmlContainer: 'rk-swal-toast-html',
    timerProgressBar: 'rk-swal-timer-bar',
  },
  didOpen: (toast) => {
    toast.onmouseenter = Swal.stopTimer;
    toast.onmouseleave = Swal.resumeTimer;
  },
});

const ICON_COLOR_MAP: Record<SweetAlertIcon, string> = {
  success: '#059669',
  error: '#E11D48',
  warning: '#D97706',
  info: '#2563EB',
  question: '#E11D48',
};

export interface WeddingToastOptions {
  title: string;
  text?: string;
  icon?: SweetAlertIcon;
  timer?: number;
}

export async function showWeddingToast({
  title,
  text,
  icon = 'success',
  timer = 2600,
}: WeddingToastOptions): Promise<void> {
  await baseToast.fire({
    icon,
    iconColor: ICON_COLOR_MAP[icon],
    title,
    text,
    timer,
  });
}

export interface WeddingModalOptions {
  title: string;
  text?: string;
  icon?: SweetAlertIcon;
  confirmText?: string;
  variant?: 'rose' | 'emerald' | 'danger';
}

export async function showWeddingModal({
  title,
  text,
  icon = 'success',
  confirmText = 'Baik, Mengerti',
  variant = 'emerald',
}: WeddingModalOptions): Promise<void> {
  const confirmModifier =
    variant === 'danger'
      ? 'rk-swal-confirm rk-swal-confirm-danger'
      : variant === 'emerald'
        ? 'rk-swal-confirm rk-swal-confirm-emerald'
        : 'rk-swal-confirm';

  await baseModal.fire({
    icon,
    iconColor: ICON_COLOR_MAP[icon],
    title,
    text,
    confirmButtonText: confirmText,
    customClass: {
      container: 'rk-swal-backdrop',
      popup: 'rk-swal-popup',
      title: 'rk-swal-title',
      htmlContainer: 'rk-swal-html',
      actions: 'rk-swal-actions',
      confirmButton: confirmModifier,
      cancelButton: 'rk-swal-cancel',
    },
  });
}

export interface WeddingConfirmOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
  icon?: SweetAlertIcon;
  variant?: 'rose' | 'emerald' | 'danger';
}

export async function confirmWeddingAction({
  title,
  text,
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  icon = 'warning',
  variant = 'danger',
}: WeddingConfirmOptions): Promise<boolean> {
  const confirmModifier =
    variant === 'danger'
      ? 'rk-swal-confirm rk-swal-confirm-danger'
      : variant === 'emerald'
        ? 'rk-swal-confirm rk-swal-confirm-emerald'
        : 'rk-swal-confirm';

  const result = await baseModal.fire({
    icon,
    iconColor: ICON_COLOR_MAP[icon],
    title,
    text,
    showCancelButton: true,
    reverseButtons: true,
    focusCancel: variant === 'danger',
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    customClass: {
      container: 'rk-swal-backdrop',
      popup: 'rk-swal-popup',
      title: 'rk-swal-title',
      htmlContainer: 'rk-swal-html',
      actions: 'rk-swal-actions',
      confirmButton: confirmModifier,
      cancelButton: 'rk-swal-cancel',
    },
  });

  return result.isConfirmed;
}
