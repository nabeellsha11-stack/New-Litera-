import { Settings } from '../models/Settings';

/** The one settings document. It is created with the defaults the first time it is asked for. */
export async function getSettings() {
    const found = await Settings.findOne({ key: 'site' }).lean();
    if (found) return found;
    try {
        await Settings.create({ key: 'site' });
    } catch (error) {
        // 11000: another request made it at the same moment. That is fine.
        if ((error as { code?: number }).code !== 11000) throw error;
    }
    return (await Settings.findOne({ key: 'site' }).lean())!;
}

type Loaded = Awaited<ReturnType<typeof getSettings>>;

/** What every visitor may know: prices, the ad (only when it is on), how the site looks and NewLitera's own social accounts. */
export function publicSettings(settings: Loaded) {
    const ads = settings.ads ?? { enabled: false, cooldownMinutes: 5, skipAfterSeconds: 5, title: '', text: '', href: '' };
    const theme = settings.theme ?? { accent: '', accentDark: '', gold: '', goldDark: '', motion: 'full', showInvite: true, showAbout: true };
    return {
        premiumFee: settings.premiumFee ?? null,
        coverMaxKb: settings.coverMaxKb ?? 700,
        comfyPlans: settings.comfyPlans,
        ads: ads.enabled
            ? { enabled: true, cooldownMinutes: ads.cooldownMinutes, skipAfterSeconds: ads.skipAfterSeconds, title: ads.title, text: ads.text, href: ads.href }
            : { enabled: false },
        theme,
        social: { instagram: settings.social?.instagram ?? '', x: settings.social?.x ?? '' },
    };
}
