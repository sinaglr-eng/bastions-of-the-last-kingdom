# Lightweight run confirmation

Preview/rollout flag: `PLAYER_CHECKPOINTS=true` on the account Worker. Do not enable on production until a gameplay smoke test and owner approval.

Enabled clients keep exact local continuation in IndexedDB and queue immutable account checkpoints after boss kills, at completed ten-wave milestones, and at the final result. Campaign victory and Endless use the same run and the existing separate campaign/end receipts. An explicit replacement first attempts to save the outgoing state. Cloud continuation on another device is as recent as its last accepted checkpoint; local continuation is still exact. Older open clients and existing in-progress legacy saves retain their old mode. A finished legacy IndexedDB save with unacknowledged commands may send its final checkpoint; its outbox is deleted only after a same-account response acknowledges the durable recovery id. An account or version conflict is not silently overridden.

The server checks ownership, immutable run identity, sequence, terminal state, known boss and champion identifiers, monotonic totals and score bounds. It uses existing transactions and reward ledgers, does not replay battles, and keeps one existing Hall of Fame. This is a lower-trust leaderboard, not proof of honest gameplay; the server does not attest to the game events a modified client reports. Existing history is not migrated or rewritten. Existing unique XP receipts and artifact rows prevent duplicate payouts. Achievement claim behavior is unchanged.

Disabling the flag stops offering the protocol to new runs and stops new legacy recoveries. A run that already negotiated checkpoints can still finish using that protocol.
