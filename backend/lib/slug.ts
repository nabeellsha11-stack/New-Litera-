/** A readable address from a title or a name: "Langit yang Masih..." -> "langit-yang-masih". */
export function slugify(title: string, fallback = 'karya', max = 60): string {
    const slug = title
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, max)
        .replace(/-+$/g, '');
    return slug || fallback;
}
