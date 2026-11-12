import { Work } from '../models/Work';

// A manuscript that was published stays "published" in its own record, but the publisher can take the work down later (and put it
// back). The writer and the publisher must see the truth, so the lists and the single manuscript carry `workStatus`: the work's own
// status ('published' or 'unpublished'). It is read when asked, never copied, so it cannot go out of date.
type WithWork = { status: string; workSlug?: string | null };

export async function withWorkStatus<T extends WithWork>(items: T[]): Promise<(T & { workStatus?: string })[]> {
    const slugs = [...new Set(items.filter((item) => item.status === 'published' && item.workSlug).map((item) => String(item.workSlug)))];
    if (slugs.length === 0) return items;
    const works = await Work.find({ slug: { $in: slugs } }).select('slug status').lean();
    const byslug = new Map(works.map((work) => [work.slug, work.status]));
    return items.map((item) => (item.status === 'published' && item.workSlug && byslug.has(item.workSlug) ? { ...item, workStatus: byslug.get(item.workSlug) } : item));
}
