import type { EventCandle, ListingEvent } from "./events";

export interface SiteOriginEnv {
  NEXT_PUBLIC_SITE_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  VERCEL_URL?: string;
  VERCEL_ENV?: string;
  PORT?: string;
}

export interface MiniCandleBar {
  ts: number;
  xCenter: number;
  wickTop: number;
  wickBottom: number;
  bodyTop: number;
  bodyHeight: number;
  up: boolean;
}

export interface MiniCandleChartModel {
  hasData: boolean;
  noticeX: number;
  preBandLeft: number;
  preBandWidth: number;
  postBandLeft: number;
  postBandWidth: number;
  bars: MiniCandleBar[];
  barWidth: number;
  minPrice: number | null;
  maxPrice: number | null;
}

export type ReturnWindowKey = "pre_24h" | "pre_1h" | "post_1h" | "post_6h";

export interface BaselineCandleDescription {
  openSec: number;
  closeSec: number;
  closeUtc: string;
  closeHmUtc: string;
  ageSec: number;
  ageText: string;
}

export function formatAgeCompact(seconds: number): string;
export function describeBaselineCandle(
  event: Pick<ListingEvent, "t" | "returns">,
  step?: number
): BaselineCandleDescription | null;
export function returnCandleSpan(
  event: Pick<ListingEvent, "t" | "returns">,
  key: ReturnWindowKey,
  step?: number
): { startSec: number; endSec: number; minutes: number; baseline: BaselineCandleDescription } | null;
export function describeReturnWindow(
  event: Pick<ListingEvent, "t" | "returns">,
  key: ReturnWindowKey,
  step?: number
): string;
export const CANONICAL_SITE_URL: string;
export function resolveSiteOrigin(env?: SiteOriginEnv): string;
export function getEventPagePath(slug: string): string;
export function getEventCardPath(slug: string): string;
export function buildEventUrl(slug: string, origin: string): string;
export function buildEventTitle(
  event: Pick<ListingEvent, "symbol" | "exchange">
): string;
export function buildEventCardAlt(
  event: Pick<ListingEvent, "symbol" | "name" | "exchange" | "t" | "returns">
): string;
export function buildEventMetadataDescription(
  event: Pick<ListingEvent, "symbol" | "exchange" | "t" | "returns" | "notice_second">
): string;
export function buildShareText(
  event: Pick<
    ListingEvent,
    "symbol" | "exchange" | "t" | "returns" | "pre_hour" | "notice_second"
  >
): string;
export function buildXIntentUrl(text: string, url: string): string;
export function buildMiniCandleChartModel(
  candles: EventCandle[],
  noticeTimeIso: string,
  options?: {
    width?: number;
    height?: number;
    padX?: number;
    padY?: number;
    windowSec?: number;
  }
): MiniCandleChartModel;
