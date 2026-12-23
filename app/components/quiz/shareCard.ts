// The story picture (9:16) a visitor can share after the quiz. Drawn in the
// browser. It shows only the result: no age, citizenship or other answers.

export interface ShareCard {
    top: string;
    count: number;
    fits: string;
    names: string[];
    more: string | null;
    cta: string;
    /** The page's heading font, so the picture matches the site. */
    fontFamily: string;
}

const W = 1080;
const H = 1920;
const PAD = 96;

/** Splits text into at most `maxLines` lines that fit, ending in "…" when it's cut. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (!line || ctx.measureText(next).width <= width) line = next;
        else {
            lines.push(line);
            line = word;
        }
    }
    lines.push(line);
    if (lines.length <= maxLines) return lines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1).trimEnd();
    return [...lines.slice(0, maxLines - 1), `${last}…`];
}

export async function drawShareCard(card: ShareCard): Promise<Blob> {
    await document.fonts.ready;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available");
    const font = (weight: number, size: number) => { ctx.font = `${weight} ${size}px ${card.fontFamily}`; };

    ctx.fillStyle = "#0058bd";
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = "#ffffff";
    font(700, 44);
    ctx.fillText("ScholarizePath", PAD, 250);
    ctx.fillStyle = "#bcd6fb";
    font(600, 46);
    ctx.fillText(card.top, PAD, 390);

    ctx.fillStyle = "#ffffff";
    font(800, 380);
    ctx.fillText(String(card.count), PAD - 14, 740);
    font(700, 76);
    let y = 860;
    for (const line of wrap(ctx, card.fits, W - PAD * 2, 2)) {
        ctx.fillText(line, PAD, y);
        y += 90;
    }

    // White panel with a few of the names.
    const panelTop = y + 10;
    font(700, 42);
    // "(King Abdullah University of …)" only repeats what the name already says.
    const names = card.names.map((n) => wrap(ctx, n.replace(/\s*\([^)]*\)/g, ""), W - PAD * 2 - 112, 2));
    const height = 56 + names.reduce((sum, lines) => sum + lines.length * 54 + 34, 0) + (card.more ? 60 : 0) + 10;
    ctx.beginPath();
    ctx.roundRect(PAD, panelTop, W - PAD * 2, height, 40);
    ctx.fill();
    let ny = panelTop + 92;
    ctx.fillStyle = "#0a1a3f";
    for (const lines of names) {
        for (const line of lines) {
            ctx.fillText(line, PAD + 56, ny);
            ny += 54;
        }
        ny += 34;
    }
    if (card.more) {
        ctx.fillStyle = "#64748b";
        font(600, 40);
        ctx.fillText(card.more, PAD + 56, ny);
    }

    ctx.fillStyle = "#ffffff";
    font(700, 56);
    const ctaY = Math.max(1600, panelTop + height + 120);
    ctx.fillText(card.cta, PAD, ctaY);
    ctx.fillStyle = "#bcd6fb";
    font(600, 46);
    ctx.fillText("scholarizepath.xyz/quiz", PAD, ctaY + 74);

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the picture"))), "image/png");
    });
}

/** Opens the phone's share sheet with the picture, or downloads it where that isn't possible. */
export async function shareOrDownload(blob: Blob, text: string): Promise<void> {
    const file = new File([blob], "scholarship-quiz.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
        try {
            await navigator.share({ files: [file], text });
            return;
        } catch (err) {
            // Closing the share sheet is a choice, not a failure.
            if (err instanceof DOMException && err.name === "AbortError") return;
        }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
