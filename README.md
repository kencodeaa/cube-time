CUBE TIME — READY FOR NEXT ROUND FIX

Files to replace in your existing project:
- room.js
- index.html
- style.css

Supabase:
- Run phase4-ready-next-round-migration.sql once in Supabase SQL Editor.
- This replaces only public.set_member_ready(uuid, boolean).
- Existing room data is not deleted or reset.

What changed:
- Adds Ready for Next Round / Unready controls directly inside the arena after a completed round.
- Keeps the existing lobby Ready control for the initial lobby.
- Shows Everyone Ready / start availability through the existing realtime refresh path.
- Shows Waiting / Ready in participant list while waiting between rounds.
- Does not show a next-round action after the configured final round; instead shows All rounds completed.
- Reuses the existing set_member_ready and start_room_round RPC flow.

Validation performed:
- JavaScript syntax check passed with node --check.
- Verified the three new HTML IDs each exist once and are referenced by room.js.

Please test with two separate browsers/devices after applying the SQL migration.
