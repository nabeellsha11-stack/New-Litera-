import { Genre } from '../models/Genre';
import { slugify } from './slug';

// A ready list of genres for cerpen, puisi, Hypertext and Interactive Fiction, so a writer can pick right away and the publisher
// does not have to type them all. The publisher can still rename, delete and add genres (routes/genres.ts).
// TODO(kanzul): the names are a first suggestion, not checked by you. Each is at most 30 letters.
export const DEFAULT_GENRES = [
    'Romansa',
    'Cinta',
    'Patah Hati',
    'Kerinduan',
    'Keluarga',
    'Persahabatan',
    'Remaja',
    'Anak',
    'Drama',
    'Komedi',
    'Satir',
    'Fantasi',
    'Fiksi Ilmiah',
    'Misteri',
    'Horor',
    'Thriller',
    'Petualangan',
    'Sejarah',
    'Budaya',
    'Religi',
    'Kehidupan',
    'Sosial',
    'Kritik Sosial',
    'Perjuangan',
    'Motivasi',
    'Alam',
    'Duka dan Kehilangan',
    'Realisme Magis',
] as const;

/**
 * Adds the default genres that are not in the list yet (matched by their address, so a genre the publisher renamed is not added
 * again). Never changes or deletes a genre. Answers how many were added and how many genres there are now.
 */
export async function addDefaultGenres(): Promise<{ added: number; total: number }> {
    const known = new Set((await Genre.find().select('slug').lean()).map((genre) => genre.slug));
    const missing = DEFAULT_GENRES.map((name) => ({ name: name.toLowerCase(), slug: slugify(name, 'genre', 30) })).filter((genre) => !known.has(genre.slug));
    let added = 0;
    for (const genre of missing) {
        try {
            await Genre.create(genre);
            added++;
        } catch (error) {
            // 11000: someone added it a moment ago. That is fine.
            if ((error as { code?: number }).code !== 11000) throw error;
        }
    }
    return { added, total: known.size + added };
}
