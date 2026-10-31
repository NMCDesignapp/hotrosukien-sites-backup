# NMC – Hỗ trợ sự kiện

Migrated from NMCDesignapp/hotrosukien main 2f9f03d81b018771ae5acf2928bc11306666b995.
Hosted on ChatGPT Sites with durable D1 storage and application-password access controls. The public hosting audience exposes only the login page and APK downloads; the Worker protects event pages and APIs with a signed HttpOnly session. INITIAL_PASSWORD_HASH bootstraps an unconfigured database server-side, and SESSION_SECRET signs sessions. Both are hosted secrets and are never included in source or APKs.
Original Vercel deployment and database are unchanged.
