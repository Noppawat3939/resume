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
  "m_body.jpg": new URL(
    "../../../../assets/bangkok-run/m_body.jpg",
    import.meta.url,
  ),
  "m_h4.jpg": new URL(
    "../../../../assets/bangkok-run/m_h4.jpg",
    import.meta.url,
  ),
  "m_neck.jpg": new URL(
    "../../../../assets/bangkok-run/m_neck.jpg",
    import.meta.url,
  ),
  "m_h1.jpg": new URL(
    "../../../../assets/bangkok-run/m_h1.jpg",
    import.meta.url,
  ),
  "m_h2.jpg": new URL(
    "../../../../assets/bangkok-run/m_h2.jpg",
    import.meta.url,
  ),
  "m_h3.jpg": new URL(
    "../../../../assets/bangkok-run/m_h3.jpg",
    import.meta.url,
  ),
  "m_o1.png": new URL(
    "../../../../assets/bangkok-run/m_o1.png",
    import.meta.url,
  ),
  "m_o2.png": new URL(
    "../../../../assets/bangkok-run/m_o2.png",
    import.meta.url,
  ),
  "m_o3.png": new URL(
    "../../../../assets/bangkok-run/m_o3.png",
    import.meta.url,
  ),
  "m_run1.json": new URL(
    "../../../../assets/bangkok-run/m_run1.json",
    import.meta.url,
  ),
  "m_run2.json": new URL(
    "../../../../assets/bangkok-run/m_run2.json",
    import.meta.url,
  ),
  "m_walk1.json": new URL(
    "../../../../assets/bangkok-run/m_walk1.json",
    import.meta.url,
  ),
  "m_walk2.json": new URL(
    "../../../../assets/bangkok-run/m_walk2.json",
    import.meta.url,
  ),
  "men.glb": new URL("../../../../assets/bangkok-run/men.glb", import.meta.url),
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
  "w_body.jpg": new URL(
    "../../../../assets/bangkok-run/w_body.jpg",
    import.meta.url,
  ),
  "w_neck.jpg": new URL(
    "../../../../assets/bangkok-run/w_neck.jpg",
    import.meta.url,
  ),
  "w_h1.jpg": new URL(
    "../../../../assets/bangkok-run/w_h1.jpg",
    import.meta.url,
  ),
  "w_h2.jpg": new URL(
    "../../../../assets/bangkok-run/w_h2.jpg",
    import.meta.url,
  ),
  "w_h3.jpg": new URL(
    "../../../../assets/bangkok-run/w_h3.jpg",
    import.meta.url,
  ),
  "w_o1.png": new URL(
    "../../../../assets/bangkok-run/w_o1.png",
    import.meta.url,
  ),
  "w_o2.png": new URL(
    "../../../../assets/bangkok-run/w_o2.png",
    import.meta.url,
  ),
  "w_o3.png": new URL(
    "../../../../assets/bangkok-run/w_o3.png",
    import.meta.url,
  ),
  "w_run1.json": new URL(
    "../../../../assets/bangkok-run/w_run1.json",
    import.meta.url,
  ),
  "w_run2.json": new URL(
    "../../../../assets/bangkok-run/w_run2.json",
    import.meta.url,
  ),
  "w_stretch.json": new URL(
    "../../../../assets/bangkok-run/w_stretch.json",
    import.meta.url,
  ),
  "women.glb": new URL(
    "../../../../assets/bangkok-run/women.glb",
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
  "kid.glb": new URL("../../../../assets/bangkok-run/kid.glb", import.meta.url),
  "kid_body.jpg": new URL(
    "../../../../assets/bangkok-run/kid_body.jpg",
    import.meta.url,
  ),
  "kid_bodyn.jpg": new URL(
    "../../../../assets/bangkok-run/kid_bodyn.jpg",
    import.meta.url,
  ),
  "kid_head.jpg": new URL(
    "../../../../assets/bangkok-run/kid_head.jpg",
    import.meta.url,
  ),
  "win.jpg": new URL("../../../../assets/bangkok-run/win.jpg", import.meta.url),
};

/** Download the scene's models, textures and motion, keyed by file name. `onProgress` gets the part that has arrived. */
export async function loadAssets(
  signal: AbortSignal,
  onProgress?: (part: number) => void,
) {
  const all = Object.entries(FILES);
  let done = 0;
  const files = await Promise.all(
    all.map(async ([name, url]) => {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`${name}: ${res.status}`);
      const file = [name, new Uint8Array(await res.arrayBuffer())] as const;
      onProgress?.(++done / all.length);
      return file;
    }),
  );
  return Object.fromEntries(files);
}
