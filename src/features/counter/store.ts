import { create } from "zustand";
import { persist } from "zustand/middleware";

interface CounterState {
	count: number;
	increment: () => void;
	reset: () => void;
}

// Example Zustand store. Once you have a real one, delete `src/features/counter/`
// and the `<Counter />` usage in `src/routes/index.tsx`.
//
// This store lives at module scope, so every request handled by the Worker
// isolate shares it. Only call the actions from event handlers and effects,
// never while rendering on the server.
export const useCounterStore = create<CounterState>()(
	persist(
		(set) => ({
			count: 0,
			increment: () => set((state) => ({ count: state.count + 1 })),
			reset: () => set({ count: 0 }),
		}),
		{
			name: "counter",
			// localStorage doesn't exist on the server. Skip the automatic read so
			// the first client render matches the server HTML; `Counter` loads the
			// saved value in an effect instead.
			skipHydration: true,
		},
	),
);
