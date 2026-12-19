// Discovery adapter boundary.
//
// STATUS: no Swiggy MCP credentials, tools or documented endpoints are configured in this project, so the
// app NEVER calls MCP and NEVER shows a simulated "live" MCP result. It uses the sample adapter below, and
// every screen that shows its output says "Sample data — MCP not connected".
//
// To add a real integration later: implement `DiscoveryAdapter` (e.g. in `mcp.ts`), keep credentials on a
// server-side proxy (never in this client bundle), return `source: 'mcp'` with real results or a real
// `error`, and switch `getDiscoveryAdapter()` to it. Only documented restaurant/event discovery
// capabilities should be used. Voting, thresholds, host approval, payments/refunds and QR check-in are custom
// prototype logic in this repo - they are not part of any verified Swiggy integration.

export type DiscoverySource = 'sample' | 'mcp';

export interface RestaurantSummary {
  id: string; // doubles as the demo host id
  name: string;
  cuisines: string[];
  note: string;
}

export interface DiscoveryResult<T> {
  source: DiscoverySource;
  connected: boolean;
  sourceLabel: string;
  items: T[];
  error?: string;
}

export interface DiscoveryAdapter {
  listRestaurants(): Promise<DiscoveryResult<RestaurantSummary>>;
}

export const MCP_STATUS = {
  configured: false as boolean,
  summary: 'Not connected. No Swiggy MCP tools, credentials or documented endpoints are available in this environment, so no MCP call is made or simulated.',
};
