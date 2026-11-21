import Bowser from "bowser";
import { isbot } from "isbot";

export type UserAgentInfo = {
  browser: string | null;
  operatingSystem: string | null;
  deviceType: string | null;
};

const MAX_FIELD_LENGTH = 64;

function clean(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, MAX_FIELD_LENGTH) : null;
}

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
      browser: clean(parser.getBrowserName()),
      operatingSystem: clean(parser.getOSName()),
      // bowser platform types: mobile | tablet | desktop | tv | bot
      deviceType: clean(parser.getPlatformType(true)),
    };
  } catch {
    return { browser: null, operatingSystem: null, deviceType: null };
  }
}
