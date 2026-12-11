# Aharon Cloud — PayMe MCP
Private, separate Node.js 22 service. Version 0.1.0 is read-only: ILS balance, future withdrawals, payout history, sales, subscriptions. No withdrawal, refund or change endpoints. Amounts are returned in minor units; wallet balances in agorot.

## Hostinger deployment
1. Confirm the intended DNS name (proposed mcp.ivrphone.org; user also mentioned mcp.ivephone.org). Create the subdomain and a separate Node.js application from this private repository. Set startup file server.js and Node 22; enable HTTPS.
2. Configure environment variables in hosting settings, never in Git: PAYME_SELLER_ID (merchant MPL), PAYME_ENV=sandbox initially, MCP_RESOURCE_URL=https://<confirmed-domain>/mcp, OAUTH_ISSUER, OAUTH_JWKS_URL, OAUTH_ALLOWED_SUB. PORT is assigned by hosting or defaults to 3000.
3. Configure a standards-compliant OAuth authorization server with PKCE S256, ChatGPT client registration (supported DCR/CIMD or pre-registered client), exact ChatGPT redirect URI, access tokens signed RS256 or ES256 with audience equal to MCP_RESOURCE_URL, scope payme:read and the authorized account owner's subject. This repo verifies JWTs and serves protected resource metadata, but does not implement the authorization server. Do not choose no-auth in ChatGPT. Use an owner-authorized OAuth identity only.
4. Install with npm install and run npm test. Start npm start. GET /health should report ok; unauthenticated POST /mcp must return 401. Test MCP with authenticated Inspector, sandbox API first. Only after verifying scope, audience, subject, amounts and endpoints, set PAYME_ENV=live with authorized production MPL and reconnect. Do not send MPL over chat or commit it.
5. Add the HTTPS /mcp endpoint as a private custom app in ChatGPT (OAuth). Connection and domain configuration require access to hosting and OAuth provider. Do not publish or share this app.

## Reference
https://docs.payme.io/payments/query-apis
https://developers.openai.com/plugins/build/auth
https://developers.openai.com/api/docs/guides/custom-mcp-server

No production account or DNS was tested as part of this initial implementation. No financial action is supported. 
