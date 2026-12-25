import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useCounterStore } from "../store";

export function Counter() {
	const count = useCounterStore((state) => state.count);
	const increment = useCounterStore((state) => state.increment);
	const reset = useCounterStore((state) => state.reset);

	// Load the saved count after hydration (the store sets `skipHydration`).
	// `persist` is missing when the browser blocks localStorage, hence the `?.`.
	useEffect(() => {
		void useCounterStore.persist?.rehydrate();
	}, []);

	return (
		<div className="flex items-center gap-2">
			<p className="text-sm text-muted-foreground">
				Zustand example: <span className="tabular-nums">{count}</span>
			</p>
			<Button variant="outline" size="sm" onClick={increment}>
				Add one
			</Button>
			<Button variant="ghost" size="sm" onClick={reset} disabled={count === 0}>
				Reset
			</Button>
		</div>
	);
}
