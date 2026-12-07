import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { loadSections } from "@/lib/run-import";
import { sessionUserId } from "@/lib/session";
import { OWNER, getUserByHandle, getUserById } from "@/lib/users";
import { FALLBACK, PALETTES, type Palette } from "@/lib/theme";
import type { Section, Slide } from "@/lib/types";

export const dynamic = "force-dynamic";

const W = 1080;
const H = 1920;
type Who = { name: string; path: string };

const fonts: Record<number, Buffer> = {};
async function font(weight: 400 | 800 | 900) {
  fonts[weight] ??= await readFile(join(process.cwd(), `node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff`));
  return fonts[weight];
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
type Stat = Extract<Slide, { kind: "stat" }>;
type List = Extract<Slide, { kind: "list" }>;
const valueSize = (v: string) => (v.length > 16 ? 70 : v.length > 11 ? 100 : v.length > 7 ? 130 : 170);

function Frame({ p, year, who, children }: { p: Palette; year: number; who: Who; children: React.ReactNode }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: W,
        height: H,
        padding: 90,
        color: "#fff",
        fontFamily: "Inter",
        position: "relative",
        background: `linear-gradient(160deg, ${p[0]}, ${p[1]} 58%, ${p[2]})`,
      }}
    >
      <div style={{ display: "flex", position: "absolute", top: -320, right: -320, width: 1000, height: 1000, borderRadius: 1000, background: "radial-gradient(circle, rgba(255,255,255,0.4), rgba(255,255,255,0))" }} />
      <div style={{ display: "flex", position: "absolute", bottom: -380, left: -380, width: 1100, height: 1100, borderRadius: 1100, background: `radial-gradient(circle, ${p[2]}, rgba(0,0,0,0))`, opacity: 0.8 }} />
      <div style={{ display: "flex", position: "absolute", left: 0, right: 0, bottom: 0, height: 700, background: "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.45))" }} />
      <div style={{ display: "flex", fontSize: 34, fontWeight: 800, letterSpacing: 8, opacity: 0.85, textTransform: "uppercase" }}>{`${who.name}'s ${year} Wrapped`}</div>
      {children}
      <div style={{ display: "flex", marginTop: "auto", fontSize: 38, fontWeight: 800, opacity: 0.9 }}>{`wrapped.huckinb.com/${who.path}`}</div>
    </div>
  );
}

function SectionCard({ s, p, year, who }: { s: Section; p: Palette; year: number; who: Who }) {
  const stats = s.slides.filter((x): x is Stat => x.kind === "stat").slice(0, 2);
  const list = s.slides.find((x): x is List => x.kind === "list");
  return (
    <Frame p={p} year={year} who={who}>
      <div style={{ display: "flex", marginTop: 90, fontSize: Math.min(230, Math.floor(900 / (Math.max(s.title.length, 1) * 0.7))), fontWeight: 900, letterSpacing: -6, lineHeight: 1.1, whiteSpace: "nowrap", flexShrink: 0, textTransform: "uppercase" }}>{s.title}</div>
      {stats.map((x) => (
        <div key={x.label} style={{ display: "flex", flexDirection: "column", marginTop: 80 }}>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 800, letterSpacing: 5, opacity: 0.8, textTransform: "uppercase" }}>{cut(x.label, 38)}</div>
          <div style={{ display: "flex", fontSize: valueSize(x.value), fontWeight: 900, letterSpacing: -6, lineHeight: 1.2 }}>{cut(x.value, 22)}</div>
          {x.sub && <div style={{ display: "flex", fontSize: 38, opacity: 0.8, marginTop: 6 }}>{cut(x.sub, 52)}</div>}
        </div>
      ))}
      {list && (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 70, padding: 44, borderRadius: 48, background: "rgba(0,0,0,0.28)" }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 800, letterSpacing: 5, opacity: 0.8, textTransform: "uppercase", marginBottom: 20 }}>{cut(list.label, 36)}</div>
          {list.items.slice(0, stats.length > 1 ? 4 : 5).map((it, n) => (
            <div key={it.name} style={{ display: "flex", alignItems: "center", marginTop: 22 }}>
              <div style={{ display: "flex", width: 90, fontSize: n === 0 ? 76 : 52, fontWeight: 900, opacity: n === 0 ? 1 : 0.5 }}>{n + 1}</div>
              <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                <div style={{ display: "flex", fontSize: n === 0 ? 50 : 40, fontWeight: 900 }}>{cut(it.name, n === 0 ? 24 : 30)}</div>
                <div style={{ display: "flex", fontSize: 30, opacity: 0.7 }}>{cut(it.value, 36)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Frame>
  );
}

function RecapCard({ sections, year, who }: { sections: Section[]; year: number; who: Who }) {
  const rows = sections
    .map((s) => ({ s, stat: s.slides.find((x): x is Stat => x.kind === "stat" && !x.label.startsWith("Music data")) }))
    .filter((r): r is { s: Section; stat: Stat } => Boolean(r.stat))
    .slice(0, 6);
  return (
    <Frame p={PALETTES.intro} year={year} who={who}>
      <div style={{ display: "flex", flexShrink: 0, marginTop: 50, fontSize: 260, fontWeight: 900, letterSpacing: -14, lineHeight: 1 }}>{String(year)}</div>
      <div style={{ display: "flex", flexShrink: 0, fontSize: 110, fontWeight: 900, letterSpacing: -4, lineHeight: 1.1 }}>Wrapped</div>
      <div style={{ display: "flex", flexDirection: "column", flexShrink: 0, marginTop: 36 }}>
        {rows.map(({ s, stat }) => (
          <div key={s.platform} style={{ display: "flex", flexDirection: "column", flexShrink: 0, marginTop: 18, padding: "20px 36px", borderRadius: 32, background: "rgba(0,0,0,0.26)" }}>
            <div style={{ display: "flex", fontSize: 28, fontWeight: 800, letterSpacing: 5, opacity: 0.75, textTransform: "uppercase" }}>{`${s.title} · ${cut(stat.label, 30)}`}</div>
            <div style={{ display: "flex", fontSize: 62, fontWeight: 900, letterSpacing: -2, lineHeight: 1.15 }}>{cut(stat.value, 22)}</div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

export async function GET(req: Request, { params }: { params: Promise<{ year: string; card: string }> }) {
  const { year: raw, card } = await params;
  const year = Number(raw);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return new Response("not found", { status: 404 });

  const handle = new URL(req.url).searchParams.get("u");
  const user = handle ? await getUserByHandle(handle) : await getUserById(OWNER);
  if (!user) return new Response("not found", { status: 404 });
  const isPrivate = !user.isPublic && (await sessionUserId()) !== user.id;
  if (isPrivate) return new Response("not found", { status: 404 });
  const who: Who = { name: user.name, path: handle ? `u/${user.handle}/${year}` : String(year) };

  const sections = await loadSections(user.id, year);
  const section = sections.find((s) => s.platform === card);
  if (!sections.length || (card !== "recap" && !section)) return new Response("not found", { status: 404 });

  const idx = section ? sections.indexOf(section) : 0;
  const p = section ? (PALETTES[section.platform] ?? FALLBACK[idx % FALLBACK.length]) : PALETTES.intro;
  const download = new URL(req.url).searchParams.has("download");

  return new ImageResponse(section ? <SectionCard s={section} p={p} year={year} who={who} /> : <RecapCard sections={sections} year={year} who={who} />, {
    width: W,
    height: H,
    fonts: [
      { name: "Inter", data: await font(400), weight: 400, style: "normal" },
      { name: "Inter", data: await font(800), weight: 800, style: "normal" },
      { name: "Inter", data: await font(900), weight: 900, style: "normal" },
    ],
    headers: {
      "Cache-Control": user.isPublic ? "public, max-age=300" : "private, no-store",
      ...(download ? { "Content-Disposition": `attachment; filename="wrapped-${year}-${card}.png"` } : {}),
    },
  });
}
