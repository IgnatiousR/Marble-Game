import { create } from "zustand";

interface JoystickState {
  x: number; // -1 to 1 (left/right)
  y: number; // -1 to 1 (forward/backward)
  setJoystick: (x: number, y: number) => void;
  resetJoystick: () => void;
}

export const useJoystick = create<JoystickState>()((set) => ({
  x: 0,
  y: 0,
  setJoystick: (x, y) => set({ x, y }),
  resetJoystick: () => set({ x: 0, y: 0 }),
}));
