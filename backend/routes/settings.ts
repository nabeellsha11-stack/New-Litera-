import { Request, Response, Router } from 'express';
import { contrast, isHex } from '../lib/color';
import { requirePublisher } from '../lib/session';
import { getSettings, publicSettings } from '../lib/settings';
import { MOTIONS, Settings } from '../models/Settings';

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
    if (!input) return { message: 'Permintaan tidak valid.' };
    const update: Record<string, unknown> = {};

    if ('premiumFee' in input) {
        const fee = money(input.premiumFee);
        if (fee === undefined) return { message: 'Biaya premium harus bilangan bulat rupiah (0 sampai 100.000.000), atau kosong.' };
        update.premiumFee = fee;
    }

    if ('coverMaxKb' in input) {
        const kb = input.coverMaxKb;
        if (typeof kb !== 'number' || !Number.isInteger(kb) || kb < 50 || kb > 5000) return { message: 'Batas gambar sampul harus 50 sampai 5000 KB.' };
        update.coverMaxKb = kb;
    }

    if ('comfyPlans' in input) {
        const plans = input.comfyPlans;
        if (!Array.isArray(plans) || plans.length !== 3) return { message: 'Harus ada tiga paket Comfy Read.' };
        const clean: { months: number; price: number | null }[] = [];
        for (const [index, plan] of plans.entries()) {
            const item = record(plan);
            const price = item ? money(item.price) : undefined;
            if (!item || item.months !== index + 1 || price === undefined) return { message: 'Harga paket harus bilangan bulat rupiah, atau kosong.' };
            clean.push({ months: index + 1, price });
        }
        update.comfyPlans = clean;
    }

    if ('ads' in input) {
        const ads = record(input.ads);
        if (!ads) return { message: 'Pengaturan iklan tidak valid.' };
        const cooldown = ads.cooldownMinutes;
        const skip = ads.skipAfterSeconds;
        const title = text(ads.title, 60);
        const body = text(ads.text, 200);
        const href = text(ads.href, 300);
        if (typeof ads.enabled !== 'boolean') return { message: 'Pengaturan iklan tidak valid.' };
        if (typeof cooldown !== 'number' || !Number.isInteger(cooldown) || cooldown < 0 || cooldown > 1440) return { message: 'Jeda iklan harus 0 sampai 1440 menit.' };
        if (typeof skip !== 'number' || !Number.isInteger(skip) || skip < 0 || skip > 60) return { message: 'Tombol lewati harus muncul setelah 0 sampai 60 detik.' };
        if (title === undefined || body === undefined || href === undefined) return { message: 'Judul iklan paling banyak 60 huruf, isi 200, tautan 300.' };
        if (href && !/^https?:\/\/[^\s]+$/i.test(href)) return { message: 'Tautan iklan harus diawali http:// atau https://.' };
        if (ads.enabled && !title && !body) return { message: 'Tulis judul atau isi iklan sebelum menyalakannya.' };
        update.ads = { enabled: ads.enabled, cooldownMinutes: cooldown, skipAfterSeconds: skip, title, text: body, href };
    }

    if ('theme' in input) {
        const theme = record(input.theme);
        if (!theme) return { message: 'Pengaturan tampilan tidak valid.' };
        const clean: Record<string, unknown> = {};
        for (const field of ['accent', 'accentDark', 'gold', 'goldDark'] as const) {
            const value = typeof theme[field] === 'string' ? (theme[field] as string).trim().toLowerCase() : '';
            if (value && !isHex(value)) return { message: 'Warna harus berbentuk #rrggbb.' };
            clean[field] = value;
        }
        // Buttons are the accent with light text; in night mode the accent is light with dark text.
        const accent = clean.accent as string;
        const accentDark = clean.accentDark as string;
        const gold = clean.gold as string;
        const goldDark = clean.goldDark as string;
        if (accent && (contrast(accent, ON_GREEN) < 4.5 || contrast(accent, PAPER) < 4.5)) {
            return { message: 'Warna utama (terang) terlalu pucat: tulisan di atasnya sulit dibaca. Pilih yang lebih gelap.' };
        }
        if (accentDark && contrast(accentDark, NIGHT) < 4.5) return { message: 'Warna utama (malam) terlalu gelap: pilih yang lebih terang.' };
        if (gold && contrast(gold, PAPER) < 3) return { message: 'Warna emas (terang) terlalu pucat. Pilih yang lebih gelap.' };
        if (goldDark && contrast(goldDark, NIGHT) < 3) return { message: 'Warna emas (malam) terlalu gelap. Pilih yang lebih terang.' };
        if (!(MOTIONS as readonly unknown[]).includes(theme.motion)) return { message: 'Pilihan gerak tidak dikenal.' };
        if (typeof theme.showInvite !== 'boolean' || typeof theme.showAbout !== 'boolean') return { message: 'Pengaturan bagian beranda tidak valid.' };
        update.theme = { ...clean, motion: theme.motion, showInvite: theme.showInvite, showAbout: theme.showAbout };
    }

    if (Object.keys(update).length === 0) return { message: 'Tidak ada yang diubah.' };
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
