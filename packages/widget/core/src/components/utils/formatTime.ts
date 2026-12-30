import type { Translator } from '@layerswap/ui-kit/localization';

export type TimeParts = { hours: number; minutes: number; seconds: number };

export function msToParts(ms: number): TimeParts {
    const totalSeconds = Math.floor(ms / 1000);
    return {
        hours: Math.floor(totalSeconds / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
    };
}

/**
 * Parse the API's average completion format (a .NET TimeSpan): "H:MM:SS",
 * "H:MM:SS.fff", or "D.HH:MM:SS(.fff)" once it reaches a day. Days fold into hours.
 */
export function parseHmsString(value: string | undefined): TimeParts | null {
    if (!value) return null;
    const match = /^(?:(\d+)\.)?(\d+):(\d+):(\d+)(?:\.\d+)?$/.exec(value.trim());
    if (!match) return null;
    const [, days, hours, minutes, seconds] = match;
    return {
        hours: Number(days ?? 0) * 24 + Number(hours),
        minutes: Number(minutes),
        seconds: Number(seconds),
    };
}

/** Total milliseconds represented by an API completion-time string (see `parseHmsString`), or undefined if unparsable. */
export function hmsToMs(value: string | undefined): number | undefined {
    const parts = parseHmsString(value);
    if (!parts) return undefined;
    return ((parts.hours * 60 + parts.minutes) * 60 + parts.seconds) * 1000;
}

/** ETA-style: "~3h" | "~12 min" | "~45s" — highest non-zero unit only. */
export function formatEtaFromMs(ms: number): string {
    const { hours, minutes, seconds } = msToParts(ms);
    if (hours > 0) return `~${hours}h`;
    if (minutes > 0) return `~${minutes} min`;
    return `~${seconds}s`;
}

/** Digital-clock format: "01:23:45" (hours omitted when zero). */
export function formatHmsClock(parts: TimeParts): string {
    const h = parts.hours > 0 ? String(parts.hours).padStart(2, '0') + ':' : '';
    const m = String(parts.minutes).padStart(2, '0');
    const s = String(parts.seconds).padStart(2, '0');
    return `${h}${m}:${s}`;
}

/** Verbose elapsed: "1h 23m 45s" — drops zero leading units. */
export function formatElapsedHms(parts: TimeParts, t?: Translator): string {
    const out: string[] = [];
    if (parts.hours) out.push(t ? t("{count}h", { count: parts.hours }) : `${parts.hours}h`);
    if (parts.minutes) out.push(t ? t("{count}m", { count: parts.minutes }) : `${parts.minutes}m`);
    if (!parts.hours && (parts.seconds || !parts.minutes)) out.push(t ? t("{count}s", { count: parts.seconds }) : `${parts.seconds}s`);
    return out.join(' ');
}

/** Pluralized words: "1 hour 23 minutes" / "45 secs". */
export function formatVerboseHms(parts: TimeParts, t?: Translator): string {
    const { hours, minutes, seconds } = parts;
    const segments: string[] = [];
    if (hours > 0) {
        const unit = hours === 1 ? 'hour' : 'hours';
        segments.push(`${hours} ${t ? t(unit) : unit}`);
    }
    if (minutes > 0) {
        const unit = minutes === 1 ? 'minute' : 'minutes';
        segments.push(`${minutes} ${t ? t(unit) : unit}`);
    }
    if (seconds > 0 && minutes === 0 && hours === 0) {
        segments.push(`${seconds} ${t ? t('secs') : 'secs'}`);
    }
    return segments.join(' ');
}
