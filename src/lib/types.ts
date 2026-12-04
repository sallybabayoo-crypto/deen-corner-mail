export type LaunchMode = 'pre_launch' | 'founding' | 'subscription_club';
export interface SiteConfig {
  launchMode: LaunchMode; waitlistOpen: boolean; salesOpen: boolean; recurringOpen: boolean; testMode: boolean;
  featuredCollection: number; announcement: string; dispatchInfo: string; supportContact: string;
  policiesApproved: boolean; reservationMinutes: number;
}
export interface ContentItem { name: string; detail?: string }
export interface Collection {
  number: number; slug: string; title: string; theme: string; colourName: string; colourHex: string; description: string;
  contents: ContentItem[]; images: { src: string; alt: string; kind: 'photo' | 'illustration' }[]; priceKobo: number;
  status: 'coming_soon' | 'available' | 'sold_out'; availability: 'coming_soon' | 'available' | 'sold_out' | 'all_reserved';
  dispatchWindow: string; productionNote: string;
}
