// Colour checks for the page builder: the site stays readable whatever the publisher picks.

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (value: string) => HEX.test(value);

function luminance(hex: string): number {
    const channel = (start: number) => {
        const v = parseInt(hex.slice(start, start + 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** The WCAG contrast ratio of two colours (1 to 21). Text needs 4.5, large shapes 3. */
export function contrast(a: string, b: string): number {
    const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (light + 0.05) / (dark + 0.05);
}
