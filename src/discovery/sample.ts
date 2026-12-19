import type { DiscoveryAdapter, DiscoveryResult, RestaurantSummary } from './adapter';
import { MCP_STATUS } from './adapter';

export const SAMPLE_LABEL = 'Sample data — Swiggy MCP not connected in this environment';

// Fictional sample restaurants. They are NOT real businesses and none has agreed to participate.
const RESTAURANTS: RestaurantSummary[] = [
  { id: 'host-biryani', name: 'Sample Biryani House', cuisines: ['Hyderabadi Biryani', 'Mughlai'], note: 'Fictional sample' },
  { id: 'host-momo', name: 'Sample Momo Corner', cuisines: ['Momos & Thukpa', 'Tibetan'], note: 'Fictional sample' },
  { id: 'host-tiffin', name: 'Sample Tiffin Room', cuisines: ['South Indian Tiffin'], note: 'Fictional sample' },
  { id: 'host-dhaba', name: 'Sample Dhaba Kitchen', cuisines: ['Punjabi Dhaba'], note: 'Fictional sample' },
  { id: 'host-rolls', name: 'Sample Roll Station', cuisines: ['Rolls & Kebabs'], note: 'Fictional sample' },
  { id: 'host-wok', name: 'Sample Wok House', cuisines: ['Indo-Chinese'], note: 'Fictional sample' },
];

export const sampleAdapter: DiscoveryAdapter = {
  async listRestaurants(): Promise<DiscoveryResult<RestaurantSummary>> {
    return { source: 'sample', connected: false, sourceLabel: SAMPLE_LABEL, items: RESTAURANTS, error: MCP_STATUS.configured ? undefined : MCP_STATUS.summary };
  },
};

/** Synchronous access for places that only need the sample host list (e.g. the host switcher). */
export const SAMPLE_RESTAURANTS = RESTAURANTS;
