import { Check, ChevronDown } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import { devDependencies } from "../../package.json";
import { measureImages } from "../encoding-results";
import { imageOptions } from "../rasterrank";

export async function renderComparison(root: string, paths: readonly string[]) {
  if (!paths.length) return "";
  const { samples, total, libraryFallbacks } = await measureImages(root, paths);
  const results = [total, ...samples];
  const bytes = (size: number) => size.toLocaleString("en-US");
  const savings = (item: typeof total) => ((1 - item.best.size / item.source) * 100).toFixed(1);
  const order = libraryFallbacks.map(({format, size}) => `${format} (${bytes(size)} bytes)`).join(" → ");
  return renderToStaticMarkup(<>
    <p>
      I integrated RasterRank into this portfolio’s Astro build. The {samples.length} original
      {samples.length === 1 ? " PNG totals" : " PNGs total"} {bytes(total.source)} bytes.
      Choosing the smallest verified file for each image reduces that to {bytes(total.best.size)} bytes,
      a {savings(total)}% reduction.
    </p>
    <figure className="encodings">
      <figcaption>Portfolio PNGs · Lossless file sizes in bytes</figcaption>
      <div className="controls" hidden>
        <span id="image-label">Image</span>
        <div className="picker">
          <button type="button" className="trigger" aria-expanded="false" aria-controls="image-options"
            aria-labelledby="image-label image-name">
            <span id="image-name">{total.name}</span><ChevronDown size={15} aria-hidden="true" />
          </button>
          <div className="popup" id="image-options" role="group" aria-labelledby="image-label" hidden>
            {results.map(({name}, i) => (
              <button key={i} type="button" aria-pressed={i === 0}>
                {name}<Check className="tick" size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>
      <span className="sr-only" role="status"></span>
      <div>
        {results.map((sample, i) => {
          const sizes = sample.rows.toSorted((a, b) => a.size - b.size);
          const max = Math.max(...sizes.map(({size}) => size));
          const winner = sample.best.format;
          return (
            <div key={sample.path} data-result="" data-path={sample.path} hidden={i !== 0}>
              <span className="sr-only">{sample.name}</span>
              <dl>
                {sizes.map(({format, size}) => (
                  <div key={format} data-format={format} className={[format === winner && "winner", format === "Original" && "original"].filter(Boolean).join(" ")}>
                    <dt>{format}</dt>
                    <dd>
                      <span className="track" aria-hidden="true"><span style={{width: size / max * 100 + "%"}}></span></span>
                      <data data-count={format} value={size}>{bytes(size)}</data>
                    </dd>
                  </div>
                ))}
              </dl>
              <p>{winner === "Original" ? "No verified encoding was smaller than the original." :
                <><strong><data data-count="percent" value={savings(sample)}>{savings(sample)}</data>% smaller</strong> {winner === "Best mix"
                  ? "by choosing the best format for each image."
                  : `with ${winner} than the original PNG${i === 0 ? "s" : ""}.`}</>
              }</p>
            </div>
          );
        })}
      </div>
      <small>RasterRank {devDependencies["@rasterrank/core"]} · {imageOptions.effort} preset · Verified at build time</small>
    </figure>
    {libraryFallbacks.length > 0 && <p>
      For the APK Shelf library screenshot, the build lists these files in the <code>&lt;picture&gt;</code> element
      in order of preference. {order}. The browser loads the first format it supports.
      RasterRank leaves out any alternative that is at least as large as the PNG fallback.
    </p>}
  </>);
}
