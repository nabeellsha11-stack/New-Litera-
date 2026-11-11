// Recommendations from what a reader liked and read. It is a plain scoring of shared tags (genres, kind, form),
// not a model: simple to explain to the reader ("because you liked X").
export interface Candidate {
    slug: string;
    title: string;
    kind: string;
    form: string;
    genres: string[];
}

const tagsOf = (work: Candidate) => [
    ...work.genres.map((genre) => ({ tag: `g:${genre}`, weight: 3 })),
    { tag: `k:${work.kind}`, weight: 2 },
    { tag: `f:${work.form}`, weight: 1 },
];

/**
 * `works` is every published work, newest first. A liked work counts three times a read one.
 * A work already liked or read is not offered again. With nothing to go on, the newest works are offered.
 */
export function recommend(works: Candidate[], liked: string[], read: string[], limit = 6): { slug: string; because: string | null }[] {
    const bySlug = new Map(works.map((work) => [work.slug, work]));
    const signals = [
        ...liked.map((slug) => ({ work: bySlug.get(slug), strength: 3 })),
        ...read.map((slug) => ({ work: bySlug.get(slug), strength: 1 })),
    ].filter((signal): signal is { work: Candidate; strength: number } => signal.work !== undefined);

    const profile = new Map<string, number>();
    for (const { work, strength } of signals) {
        for (const { tag, weight } of tagsOf(work)) profile.set(tag, (profile.get(tag) ?? 0) + weight * strength);
    }

    const seen = new Set([...liked, ...read]);
    const scored = works
        .filter((work) => !seen.has(work.slug))
        .map((work, order) => {
            let score = 0;
            for (const { tag, weight } of tagsOf(work)) score += (profile.get(tag) ?? 0) * weight;
            // The work the reader has that shares the most with this one: the reason shown.
            let because: string | null = null;
            let best = 0;
            for (const { work: signal, strength } of signals) {
                const shared = tagsOf(signal).filter((a) => tagsOf(work).some((b) => b.tag === a.tag)).reduce((sum, a) => sum + a.weight, 0) * strength;
                if (shared > best) {
                    best = shared;
                    because = signal.title;
                }
            }
            return { slug: work.slug, score, because: score > 0 ? because : null, order };
        })
        // Best score first; at the same score, the newer work (lower `order`).
        .sort((a, b) => b.score - a.score || a.order - b.order);

    return scored.slice(0, limit).map(({ slug, because }) => ({ slug, because }));
}
