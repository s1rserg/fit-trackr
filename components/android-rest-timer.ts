import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

interface NativeTimerSnapshot {
  revision: number;
  endTime: number;
  duration: number;
}

interface NativeRestTimer {
  sync(state: NativeTimerSnapshot & {
    visible: boolean;
    exercise: string;
    sound: boolean;
  }): Promise<NativeTimerSnapshot>;
  addListener(
    eventName: "timerChanged",
    listener: (state: NativeTimerSnapshot) => void,
  ): Promise<PluginListenerHandle>;
}

const plugin = registerPlugin<NativeRestTimer>("WorkoutRestTimer");

export function getAndroidRestTimer() {
  return Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("WorkoutRestTimer")
    ? plugin
    : null;
}

export type { NativeTimerSnapshot };
