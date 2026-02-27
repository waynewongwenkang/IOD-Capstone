// Jest DOM setup - runs after Jest environment is initialized
import '@testing-library/jest-dom';

// Polyfill / mock ResizeObserver for jsdom environment used in Jest
// Some components use ResizeObserver; jsdom in CI/local tests may not provide it.
// Provide a lightweight mock that invokes the callback with a reasonable
// contentRect so components depending on initial sizes can run in tests.
(global as any).ResizeObserver = (class {
	cb: any;
	constructor(cb: any) {
		this.cb = cb;
	}
	observe() {
		// simulate an initial observation with a default height
		try {
			this.cb([{ contentRect: { height: 100, width: 100 } }]);
		} catch (e) {
			// swallow errors in environment where callback may expect browser APIs
		}
	}
	unobserve() {}
	disconnect() {}
} as any);
