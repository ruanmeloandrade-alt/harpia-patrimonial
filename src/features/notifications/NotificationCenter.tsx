import { Bell } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../core/auth/AuthProvider';
import { useAppRouter } from '../../core/router/router';
import { getUserPreferences, type UserPreferences } from '../settings/user-preferences-service';
import { formatRuntimeDateTime } from '../settings/runtime-preferences';
import {
  listUnreadNotifications,
  markNotificationRead,
  subscribeUserNotifications,
  type UserNotification,
} from './notification-service';

function playNotificationSound() {
  try {
    const AudioContextCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    const context = new AudioContextCtor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 760;
    gain.gain.value = 0.045;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.13);
    oscillator.addEventListener('ended', () => void context.close());
  } catch {
    // Som é complementar; falha de áudio não interrompe a notificação.
  }
}

export function NotificationCenter() {
  const auth = useAuth();
  const { navigate } = useAppRouter();
  const [items, setItems] = useState<UserNotification[]>([]);
  const [toasts, setToasts] = useState<UserNotification[]>([]);
  const [open, setOpen] = useState(false);
  const preferencesRef = useRef<UserPreferences | null>(null);
  const userId = auth.user?.id;

  useEffect(() => {
    if (!userId) return;
    let mounted = true;

    let changed = false;
    const arrived = new Set<string>();
    const timers = new Set<number>();
    void getUserPreferences(userId).then(preferences => {
      if (mounted && !changed) preferencesRef.current = preferences;
    }).catch(() => undefined);
    void listUnreadNotifications(userId).then(notifications => {
      if (!mounted) return;
      const previous = notifications.filter(n => n.user_id === userId && !arrived.has(n.id));
      setItems(current => [...current, ...previous].slice(0,20));
    }).catch(() => undefined);

    const preferenceListener = (event: Event) => {
      const next = (event as CustomEvent<UserPreferences & { user_id:string }>).detail;
      if (next?.user_id === userId) {
        changed = true;
        preferencesRef.current = next;
        if (!next.popup_notifications) setToasts([]);
      }
    };
    window.addEventListener('harpia:user-preferences-updated', preferenceListener);

    const unsubscribe = subscribeUserNotifications(userId, (notification) => {
      if (!mounted || notification.user_id !== userId || notification.read_at || arrived.has(notification.id)) return;
      arrived.add(notification.id);
      if (arrived.size > 250) arrived.delete(arrived.values().next().value!);
      const preferences = preferencesRef.current;
      setItems((current) => [notification, ...current.filter(n => n.id !== notification.id)].slice(0, 20));

      if (preferences?.popup_notifications) {
        setToasts((current) => [notification, ...current].slice(0, 4));
        const timer = window.setTimeout(() => {
          timers.delete(timer);
          setToasts((current) => current.filter((item) => item.id !== notification.id));
        }, 7000);
        timers.add(timer);
      }

      if (preferences?.sound_notifications) playNotificationSound();

      if (
        preferences?.browser_notifications
        && typeof Notification !== 'undefined'
        && Notification.permission === 'granted'
      ) {
        try {
          new Notification(notification.title, { body: notification.body });
        } catch { /* O navegador pode exigir um serviço em segundo plano. O sino continua disponível. */ }
      }
    });

    return () => {
      mounted = false;
      timers.forEach(timer => window.clearTimeout(timer));
      window.removeEventListener('harpia:user-preferences-updated', preferenceListener);
      unsubscribe();
    };
  }, [userId]);

  async function openNotification(notification: UserNotification) {
    try {
      await markNotificationRead(notification.id);
    } catch {
      // A navegação não deve ser bloqueada por falha ao marcar como lida.
    }
    setItems((current) => current.filter((item) => item.id !== notification.id));
    setToasts((current) => current.filter((item) => item.id !== notification.id));
    if (notification.href) navigate(notification.href);
  }

  if (!userId) return null;

  return (
    <>
      <div className="notification-center">
        <button
          type="button"
          className={items.length ? 'notification-center__bell has-unread' : 'notification-center__bell'}
          onClick={() => setOpen((value) => !value)}
          aria-label="Notificações" aria-expanded={open}
        >
          <Bell size={18} aria-hidden="true"/>
          {items.length ? <b>{items.length > 99 ? '99+' : items.length}</b> : null}
        </button>
        {open ? (
          <div className="notification-center__panel">
            <div className="notification-center__head"><strong>Notificações</strong><span>{items.length} não lida(s)</span></div>
            {items.length === 0 ? (
              <div className="notification-center__empty">Nenhuma notificação pendente.</div>
            ) : items.map((item) => (
              <button type="button" className="notification-center__item" key={item.id} onClick={() => void openNotification(item)}>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
                <small>{formatRuntimeDateTime(item.created_at)}</small>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="notification-toasts" aria-live="polite">
        {toasts.map((item) => (
          <button type="button" className="notification-toast" key={item.id} onClick={() => void openNotification(item)}>
            <strong>{item.title}</strong>
            <span>{item.body}</span>
          </button>
        ))}
      </div>
    </>
  );
}
