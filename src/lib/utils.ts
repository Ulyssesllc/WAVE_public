import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTime(date: Date | number) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: 'numeric',
    hour12: true,
  }).format(date);
}

export function checkUserStatus(uDat: any) {
  if (!uDat) return false;
  let isActuallyOnline = uDat.isOnline;
  if (isActuallyOnline && uDat.lastSeen) {
    const lastSeenTime = uDat.lastSeen.toDate ? uDat.lastSeen.toDate() : new Date(uDat.lastSeen);
    const diffMinutes = (Date.now() - lastSeenTime.getTime()) / 1000 / 60;
    if (diffMinutes > 4) {
      isActuallyOnline = false;
    }
  }
  return isActuallyOnline;
}
