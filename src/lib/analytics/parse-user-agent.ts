import Bowser from "bowser";
import { isbot } from "isbot";

import { trimToNull } from "@/lib/string";

export type UserAgentInfo = {
  browser: string | null;
  operatingSystem: string | null;
  deviceType: string | null;
};

const MAX_FIELD_LENGTH = 64;

/**
 * Known bots are classified with isbot. A missing User-Agent is treated as a
 * bot as well: real browsers always send one, so this keeps human metrics clean.
 */
export function isBotRequest(userAgent: string | null | undefined): boolean {
  if (!userAgent || !userAgent.trim()) return true;
  return isbot(userAgent);
}

export function parseUserAgent(userAgent: string | null | undefined): UserAgentInfo {
  if (!userAgent || !userAgent.trim()) {
    return { browser: null, operatingSystem: null, deviceType: null };
  }
  try {
    const parser = Bowser.getParser(userAgent);
    return {
      browser: trimToNull(parser.getBrowserName(), MAX_FIELD_LENGTH),
      operatingSystem: trimToNull(parser.getOSName(), MAX_FIELD_LENGTH),
      // bowser platform types: mobile | tablet | desktop | tv | bot
      deviceType: trimToNull(parser.getPlatformType(true), MAX_FIELD_LENGTH),
    };
  } catch {
    return { browser: null, operatingSystem: null, deviceType: null };
  }
}
