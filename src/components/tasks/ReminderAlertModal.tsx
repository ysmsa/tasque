import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BellRing, CheckCircle2, Clock, X } from "lucide-react";
import { isTauriRuntime } from "../../lib/api";
import type { ReminderFiredPayload } from "../../lib/types";
import { useTaskStore } from "../../stores/taskStore";

function playAlertTone() {
  try {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Audio playback may be blocked in headless environments.
  }
}

export function ReminderAlertModal() {
  const { t } = useTranslation();
  const { snoozeReminder, dismissReminder, setTaskStatus, loadNotificationLog } = useTaskStore();
  const [queue, setQueue] = useState<ReminderFiredPayload[]>([]);
  const [customMinutes, setCustomMinutes] = useState("10");

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;

    void (async () => {
      const { listen } = await import("@tauri-apps/api/event");
      unlisten = await listen<ReminderFiredPayload>("reminder:fired", (event) => {
        const payload = event.payload;
        if (payload.channel === "sound" || payload.channel === "fullscreen") {
          playAlertTone();
        }
        if (payload.channel !== "toast") {
          setQueue((prev) => [...prev, payload]);
        }
        void loadNotificationLog();
      });
    })();

    return () => {
      unlisten?.();
    };
  }, [loadNotificationLog]);

  const active = queue[0];
  if (!active) return null;

  const popQueue = () => setQueue((prev) => prev.slice(1));

  const handleSnooze = async (minutes: number) => {
    await snoozeReminder(active.reminderId, minutes);
    popQueue();
  };

  const handleComplete = async () => {
    await setTaskStatus(active.taskId, "completed");
    await dismissReminder(active.reminderId);
    popQueue();
  };

  const handleDismiss = async () => {
    await dismissReminder(active.reminderId);
    popQueue();
  };

  const isFullscreen = active.channel === "fullscreen";

  return (
    <div
      className={`modal-backdrop${isFullscreen ? " modal-backdrop--fullscreen" : ""}`}
      role="alertdialog"
      aria-modal="true"
    >
      <div className="modal">
        <div className="modal__head">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <BellRing size={18} />
            <h2>{active.title}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => void handleDismiss()}
            aria-label={t("tasks.dismiss")}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal__body">
          {active.body ? <p>{active.body}</p> : null}

          <div className="snooze-row">
            <button type="button" className="button" onClick={() => void handleSnooze(5)}>
              <Clock size={14} aria-hidden="true" />
              {t("tasks.snooze5")}
            </button>
            <button type="button" className="button" onClick={() => void handleSnooze(15)}>
              <Clock size={14} aria-hidden="true" />
              {t("tasks.snooze15")}
            </button>
            <button type="button" className="button" onClick={() => void handleSnooze(60)}>
              <Clock size={14} aria-hidden="true" />
              {t("tasks.snooze60")}
            </button>
          </div>

          <div className="inline-form">
            <input
              type="number"
              min={1}
              className="input"
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              aria-label={t("tasks.snoozeCustom")}
            />
            <button
              type="button"
              className="button"
              onClick={() => void handleSnooze(Math.max(1, Number.parseInt(customMinutes, 10) || 10))}
            >
              {t("tasks.snooze")}
            </button>
          </div>

          <div className="modal__foot">
            <button type="button" className="button" onClick={() => void handleDismiss()}>
              {t("tasks.dismiss")}
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={() => void handleComplete()}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              {t("tasks.markCompleted")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
