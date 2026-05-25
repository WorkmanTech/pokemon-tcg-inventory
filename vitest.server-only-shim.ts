// Test-only shim. The real `server-only` package throws on import in any
// non-server bundle; tests run server-side logic in jsdom, so we map the
// import to a noop. See `vitest.config.mts` for the alias.
export {};
