// vite の define で process.env を置き換えない。値が文字列に固定され、vi.stubEnv で差し替えられなくなるため
Object.assign(globalThis, { process: { env: { NODE_ENV: 'test' } } });
