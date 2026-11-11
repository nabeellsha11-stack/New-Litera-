import { Genre } from '../models/Genre';

export const MAX_GENRES = 3;

/** Reads the genres a writer or the publisher chose (slugs). 0 to 3, no repeats, and each must be in the genre list. */
export async function checkGenres(raw: unknown): Promise<{ genres: string[] } | { message: string }> {
    if (raw === undefined || raw === null) return { genres: [] };
    if (!Array.isArray(raw) || raw.some((item) => typeof item !== 'string')) return { message: 'Genre tidak valid.' };
    const genres = [...new Set(raw as string[])];
    if (genres.length > MAX_GENRES) return { message: `Pilih paling banyak ${MAX_GENRES} genre.` };
    if (genres.length > 0) {
        const known = new Set((await Genre.find({ slug: { $in: genres } }).select('slug').lean()).map((genre) => genre.slug));
        const unknown = genres.find((slug) => !known.has(slug));
        if (unknown) return { message: `Genre "${unknown}" tidak ada dalam daftar.` };
    }
    return { genres };
}
