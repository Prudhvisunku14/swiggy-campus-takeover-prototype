import type { DiscoveryAdapter } from './adapter';
import { sampleAdapter } from './sample';

/** The only place that decides which adapter is used. Today: always the sample adapter (MCP is not configured). */
export function getDiscoveryAdapter(): DiscoveryAdapter {
  return sampleAdapter;
}

export * from './adapter';
export { SAMPLE_LABEL, SAMPLE_RESTAURANTS } from './sample';
