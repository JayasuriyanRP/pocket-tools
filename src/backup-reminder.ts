const KEY = 'pocket-tools-last-export';
const SNOOZE_KEY = 'pocket-tools-backup-snooze';
export const REMINDER_DAYS = 14;
const DAY = 86_400_000;

function read(key: string) {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}
function write(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    // Reminder state is best-effort only.
  }
}

export const markExported = () => write(KEY);
export const snoozeReminder = () => write(SNOOZE_KEY);

export function reminderDue(hasData: boolean, now = Date.now()) {
  if (!hasData) return false;
  const last = Math.max(read(KEY), read(SNOOZE_KEY));
  return now - last > REMINDER_DAYS * DAY;
}
