// Compatibility entry: verify the current connected adventure against the real provider.
process.argv.push('--live');
await import('./verify-exhibition-episodes.js');
