// Every file is a `new URL(..., import.meta.url)`, so the bundler hashes it and adds the basePath used on GitHub Pages.
const FILES: Record<string, URL> = {
  "asp_d.jpg": new URL(
    "../../../../assets/bangkok-run/asp_d.jpg",
    import.meta.url,
  ),
  "asp_n.jpg": new URL(
    "../../../../assets/bangkok-run/asp_n.jpg",
    import.meta.url,
  ),
  "cor_d.jpg": new URL(
    "../../../../assets/bangkok-run/cor_d.jpg",
    import.meta.url,
  ),
  "cor_n.jpg": new URL(
    "../../../../assets/bangkok-run/cor_n.jpg",
    import.meta.url,
  ),
  "f12.glb": new URL("../../../../assets/bangkok-run/f12.glb", import.meta.url),
  "f12_b.jpg": new URL(
    "../../../../assets/bangkok-run/f12_b.jpg",
    import.meta.url,
  ),
  "f12_h.jpg": new URL(
    "../../../../assets/bangkok-run/f12_h.jpg",
    import.meta.url,
  ),
  "f12_o.png": new URL(
    "../../../../assets/bangkok-run/f12_o.png",
    import.meta.url,
  ),
  "f8.glb": new URL("../../../../assets/bangkok-run/f8.glb", import.meta.url),
  "f8_b.jpg": new URL(
    "../../../../assets/bangkok-run/f8_b.jpg",
    import.meta.url,
  ),
  "f8_h.jpg": new URL(
    "../../../../assets/bangkok-run/f8_h.jpg",
    import.meta.url,
  ),
  "f8_o.png": new URL(
    "../../../../assets/bangkok-run/f8_o.png",
    import.meta.url,
  ),
  "gra_d.jpg": new URL(
    "../../../../assets/bangkok-run/gra_d.jpg",
    import.meta.url,
  ),
  "gra_n.jpg": new URL(
    "../../../../assets/bangkok-run/gra_n.jpg",
    import.meta.url,
  ),
  "idle.json": new URL(
    "../../../../assets/bangkok-run/idle.json",
    import.meta.url,
  ),
  "m1.glb": new URL("../../../../assets/bangkok-run/m1.glb", import.meta.url),
  "m10.glb": new URL("../../../../assets/bangkok-run/m10.glb", import.meta.url),
  "m10_b.jpg": new URL(
    "../../../../assets/bangkok-run/m10_b.jpg",
    import.meta.url,
  ),
  "m10_h.jpg": new URL(
    "../../../../assets/bangkok-run/m10_h.jpg",
    import.meta.url,
  ),
  "m10_o.png": new URL(
    "../../../../assets/bangkok-run/m10_o.png",
    import.meta.url,
  ),
  "m1_b.jpg": new URL(
    "../../../../assets/bangkok-run/m1_b.jpg",
    import.meta.url,
  ),
  "m1_h.jpg": new URL(
    "../../../../assets/bangkok-run/m1_h.jpg",
    import.meta.url,
  ),
  "m1_o.png": new URL(
    "../../../../assets/bangkok-run/m1_o.png",
    import.meta.url,
  ),
  "m9.glb": new URL("../../../../assets/bangkok-run/m9.glb", import.meta.url),
  "m9_b.jpg": new URL(
    "../../../../assets/bangkok-run/m9_b.jpg",
    import.meta.url,
  ),
  "m9_h.jpg": new URL(
    "../../../../assets/bangkok-run/m9_h.jpg",
    import.meta.url,
  ),
  "m9_o.png": new URL(
    "../../../../assets/bangkok-run/m9_o.png",
    import.meta.url,
  ),
  "pav_d.jpg": new URL(
    "../../../../assets/bangkok-run/pav_d.jpg",
    import.meta.url,
  ),
  "pav_n.jpg": new URL(
    "../../../../assets/bangkok-run/pav_n.jpg",
    import.meta.url,
  ),
  "pla_d.jpg": new URL(
    "../../../../assets/bangkok-run/pla_d.jpg",
    import.meta.url,
  ),
  "pla_n.jpg": new URL(
    "../../../../assets/bangkok-run/pla_n.jpg",
    import.meta.url,
  ),
  "rain.json": new URL(
    "../../../../assets/bangkok-run/rain.json",
    import.meta.url,
  ),
  "rain_a.jpg": new URL(
    "../../../../assets/bangkok-run/rain_a.jpg",
    import.meta.url,
  ),
  "rain_c.jpg": new URL(
    "../../../../assets/bangkok-run/rain_c.jpg",
    import.meta.url,
  ),
  "rain_w.jpg": new URL(
    "../../../../assets/bangkok-run/rain_w.jpg",
    import.meta.url,
  ),
  "run.json": new URL(
    "../../../../assets/bangkok-run/run.json",
    import.meta.url,
  ),
  "run_body.jpg": new URL(
    "../../../../assets/bangkok-run/run_body.jpg",
    import.meta.url,
  ),
  "run_bodyn.jpg": new URL(
    "../../../../assets/bangkok-run/run_bodyn.jpg",
    import.meta.url,
  ),
  "run_hair.png": new URL(
    "../../../../assets/bangkok-run/run_hair.png",
    import.meta.url,
  ),
  "run_head.jpg": new URL(
    "../../../../assets/bangkok-run/run_head.jpg",
    import.meta.url,
  ),
  "run_shoe.jpg": new URL(
    "../../../../assets/bangkok-run/run_shoe.jpg",
    import.meta.url,
  ),
  "run_watch.jpg": new URL(
    "../../../../assets/bangkok-run/run_watch.jpg",
    import.meta.url,
  ),
  "runner.glb": new URL(
    "../../../../assets/bangkok-run/runner.glb",
    import.meta.url,
  ),
  "sky.jpg": new URL("../../../../assets/bangkok-run/sky.jpg", import.meta.url),
  "small.json": new URL(
    "../../../../assets/bangkok-run/small.json",
    import.meta.url,
  ),
  "small_a.jpg": new URL(
    "../../../../assets/bangkok-run/small_a.jpg",
    import.meta.url,
  ),
  "small_c.jpg": new URL(
    "../../../../assets/bangkok-run/small_c.jpg",
    import.meta.url,
  ),
  "small_w.jpg": new URL(
    "../../../../assets/bangkok-run/small_w.jpg",
    import.meta.url,
  ),
  "tra_d.jpg": new URL(
    "../../../../assets/bangkok-run/tra_d.jpg",
    import.meta.url,
  ),
  "tra_n.jpg": new URL(
    "../../../../assets/bangkok-run/tra_n.jpg",
    import.meta.url,
  ),
  "walk.json": new URL(
    "../../../../assets/bangkok-run/walk.json",
    import.meta.url,
  ),
  "wide.json": new URL(
    "../../../../assets/bangkok-run/wide.json",
    import.meta.url,
  ),
  "wide_a.jpg": new URL(
    "../../../../assets/bangkok-run/wide_a.jpg",
    import.meta.url,
  ),
  "wide_c.jpg": new URL(
    "../../../../assets/bangkok-run/wide_c.jpg",
    import.meta.url,
  ),
  "wide_w.jpg": new URL(
    "../../../../assets/bangkok-run/wide_w.jpg",
    import.meta.url,
  ),
  "win.jpg": new URL("../../../../assets/bangkok-run/win.jpg", import.meta.url),
};

/** Download the scene's models, textures and motion, keyed by file name. */
export async function loadAssets(signal: AbortSignal) {
  const files = await Promise.all(
    Object.entries(FILES).map(async ([name, url]) => {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`${name}: ${res.status}`);
      return [name, new Uint8Array(await res.arrayBuffer())] as const;
    }),
  );
  return Object.fromEntries(files);
}
