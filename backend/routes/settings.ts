import { Request, Response, Router } from 'express';
import { contrast, isHex } from '../lib/color';
import { requirePublisher } from '../lib/session';
import { getSettings, publicSettings } from '../lib/settings';
import { MOTIONS, Settings } from '../models/Settings';
import { msg } from '../lib/i18n';

// The site's settings. Everyone may read the public part (prices, the ad, how the site looks); only the
// publisher reads all of it and changes it.
export const settingsRouter = Router();

settingsRouter.get('/public', async (req: Request, res: Response) => {
    res.json(publicSettings(await getSettings()));
});

settingsRouter.get('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    res.json(await getSettings());
});

// The page's own colours. A colour must stay readable with the text that goes on it, whatever the publisher picks.
// (The site's original colours: paper #eeeade with text on green #f5f1e6; night #121a15.)
const PAPER = '#eeeade';
const ON_GREEN = '#f5f1e6';
const NIGHT = '#121a15';

// An account address on the network itself: https://www.instagram.com/<name>/ and https://x.com/<name> (twitter.com is still accepted).
const SOCIAL = {
    instagram: /^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]{1,30}\/?$/,
    x: /^https:\/\/(www\.)?(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/?$/,
};

const money = (value: unknown): number | null | undefined => {
    if (value === null || value === '') return null;
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100_000_000) return value;
    return undefined;
};
const text = (value: unknown, max: number) => (typeof value === 'string' && value.trim().length <= max ? value.trim() : undefined);
const record = (value: unknown): Record<string, unknown> | null => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null);

/** Reads what the publisher sent and returns the update to store, or the message to show. Only what was sent changes. */
function readUpdate(body: unknown): { update: Record<string, unknown> } | { message: string } {
    const input = record(body);
    if (!input) return { message: msg('common.the-request-is-not-valid') };
    const update: Record<string, unknown> = {};

    if ('premiumFee' in input) {
        const fee = money(input.premiumFee);
        if (fee === undefined) return { message: msg('settings.the-premium-fee-must-be') };
        update.premiumFee = fee;
    }

    if ('coverMaxKb' in input) {
        const kb = input.coverMaxKb;
        if (typeof kb !== 'number' || !Number.isInteger(kb) || kb < 50 || kb > 5000) return { message: msg('settings.the-cover-picture-limit-must') };
        update.coverMaxKb = kb;
    }

    if ('comfyPlans' in input) {
        const plans = input.comfyPlans;
        if (!Array.isArray(plans) || plans.length !== 3) return { message: msg('settings.there-must-be-three-comfy') };
        const clean: { months: number; price: number | null }[] = [];
        for (const [index, plan] of plans.entries()) {
            const item = record(plan);
            const price = item ? money(item.price) : undefined;
            if (!item || item.months !== index + 1 || price === undefined) return { message: msg('settings.a-plan-price-must-be') };
            clean.push({ months: index + 1, price });
        }
        update.comfyPlans = clean;
    }

    if ('ads' in input) {
        const ads = record(input.ads);
        if (!ads) return { message: msg('settings.the-ad-settings-are-not') };
        const cooldown = ads.cooldownMinutes;
        const skip = ads.skipAfterSeconds;
        const title = text(ads.title, 60);
        const body = text(ads.text, 200);
        const href = text(ads.href, 300);
        if (typeof ads.enabled !== 'boolean') return { message: msg('settings.the-ad-settings-are-not') };
        if (typeof cooldown !== 'number' || !Number.isInteger(cooldown) || cooldown < 0 || cooldown > 1440) return { message: msg('settings.the-time-between-ads-must') };
        if (typeof skip !== 'number' || !Number.isInteger(skip) || skip < 0 || skip > 60) return { message: msg('settings.the-skip-button-must-appear') };
        if (title === undefined || body === undefined || href === undefined) return { message: msg('settings.the-ad-title-can-be') };
        if (href && !/^https?:\/\/[^\s]+$/i.test(href)) return { message: msg('settings.the-ad-link-must-start') };
        if (ads.enabled && !title && !body) return { message: msg('settings.write-an-ad-title-or') };
        update.ads = { enabled: ads.enabled, cooldownMinutes: cooldown, skipAfterSeconds: skip, title, text: body, href };
    }

    if ('theme' in input) {
        const theme = record(input.theme);
        if (!theme) return { message: msg('settings.the-appearance-settings-are-not') };
        const clean: Record<string, unknown> = {};
        for (const field of ['accent', 'accentDark', 'gold', 'goldDark'] as const) {
            const value = typeof theme[field] === 'string' ? (theme[field] as string).trim().toLowerCase() : '';
            if (value && !isHex(value)) return { message: msg('settings.a-colour-must-be-written') };
            clean[field] = value;
        }
        // Buttons are the accent with light text; in night mode the accent is light with dark text.
        const accent = clean.accent as string;
        const accentDark = clean.accentDark as string;
        const gold = clean.gold as string;
        const goldDark = clean.goldDark as string;
        if (accent && (contrast(accent, ON_GREEN) < 4.5 || contrast(accent, PAPER) < 4.5)) {
            return { message: msg('settings.the-main-colour-light-is') };
        }
        if (accentDark && contrast(accentDark, NIGHT) < 4.5) return { message: msg('settings.the-main-colour-night-is') };
        if (gold && contrast(gold, PAPER) < 3) return { message: msg('settings.the-gold-colour-light-is') };
        if (goldDark && contrast(goldDark, NIGHT) < 3) return { message: msg('settings.the-gold-colour-night-is') };
        if (!(MOTIONS as readonly unknown[]).includes(theme.motion)) return { message: msg('settings.unknown-motion-choice') };
        if (typeof theme.showInvite !== 'boolean' || typeof theme.showAbout !== 'boolean') return { message: msg('settings.the-home-page-section-settings') };
        update.theme = { ...clean, motion: theme.motion, showInvite: theme.showInvite, showAbout: theme.showAbout };
    }

    if ('social' in input) {
        const social = record(input.social);
        if (!social) return { message: msg('common.the-request-is-not-valid') };
        const instagram = text(social.instagram, 200);
        const x = text(social.x, 200);
        // Only a link to the network itself, so the footer can never send a visitor somewhere else.
        if (instagram === undefined || (instagram && !SOCIAL.instagram.test(instagram))) return { message: msg('settings.the-instagram-link-must-be') };
        if (x === undefined || (x && !SOCIAL.x.test(x))) return { message: msg('settings.the-x-link-must-be') };
        update.social = { instagram, x };
    }

    if (Object.keys(update).length === 0) return { message: msg('settings.nothing-was-changed') };
    return { update };
}

settingsRouter.put('/', async (req: Request, res: Response) => {
    if (!(await requirePublisher(req, res))) return;
    const result = readUpdate(req.body);
    if ('message' in result) return void res.status(400).json({ message: result.message });
    await getSettings();
    await Settings.updateOne({ key: 'site' }, { $set: result.update });
    res.json(await getSettings());
});
