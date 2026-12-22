import type { Project } from "../projects";

// The metal, glass and enamel share the emblem's currentColor. Scope paint
// servers by icon so the overview and individual pages use the same artwork.
export default function Relief({ icon }: { icon: Project["icon"] }) {
  const id = (name: string) => `${icon}-${name}`;
  const paint = (name: string) => `url(#${id(name)})`;
  const metal = paint("metal"), face = paint("face"), shade = paint("shade");
  const bead = paint("bead"), glass = paint("glass"), edge = paint("edge");
  const white = "#fff", black = "#090b15", steel = "#747d90";
  const color = "currentColor";
  const gradients = {
    metal: [white, "#a0a9bd", "#f4f7ff", steel, "#d6dce8", "#676d80"],
    face: [white, color, color, "#303444"],
    shade: [black, color, "#20202c"],
    edge: [white, white, color, steel],
    glass: [white, "#ffffff44", "#ffffff0a"],
    barrel: ["#141624", color, white, color, color, steel, black, color],
  };
  const cog = icon === "gear" ? Array.from({ length: 12 }, (_, i) => {
    const point = (angle: number, r: number) => {
      const t = (i * 30 + angle) * Math.PI / 180;
      return `${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`;
    };
    return `${i ? "L" : "M"}${point(-10, 47)} L${point(-7, 58)} ${point(7, 58)} ${point(10, 47)}`;
  }).join("") + "Z" : "";
  return (
    <g className="relief" display="none" transform="translate(170 83)" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        {Object.entries(gradients).map(([name, stops]) =>
          <linearGradient key={name} id={id(name)} x2={name === "barrel" ? "1" : ".24"} y2={name === "barrel" ? "0" : "1"}>
            {stops.map((stop, i) =>
              <stop key={i} offset={i / (stops.length - 1)} stopColor={stop}/>
            )}
          </linearGradient>
        )}
        <radialGradient id={id("bead")} cx=".34" cy=".23" r=".78">
          <stop stopColor="white"/><stop offset=".23" stopColor={color}/>
          <stop offset=".56" stopColor={color}/><stop offset="1" stopColor={black}/>
        </radialGradient>
        <radialGradient id={id("shadow")}>
          <stop stopColor="black" stopOpacity=".82"/><stop offset="1" stopColor="black" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cy="59" rx="75" ry="12" fill={paint("shadow")}/>
      {icon === "silicon" && <g transform="rotate(-7)">
        {[0, 90, 180, 270].map((angle) =>
          <g key={angle} transform={`rotate(${angle})`}>
            {[-30, -15, 0, 15, 30].map((x) =>
              <rect key={x} x={x-4} y="-57" width="8" height="18" rx="2"
                fill={metal} stroke={black}/>)}
          </g>)}
        <rect x="-45" y="-41" width="90" height="90" rx="9" fill={black} stroke="#000" strokeWidth="2"/>
        <rect x="-45" y="-46" width="90" height="90" rx="9" fill={metal} stroke={white}/>
        <rect x="-42" y="-43" width="84" height="84" rx="7" fill={black} stroke={steel}/>
        <circle cx="-36" cy="-37" r="2.3" fill={bead}/>
        <rect x="-33" y="-34" width="66" height="66" rx="10" fill={shade} stroke={edge} strokeWidth="2"/>
        <rect x="-30" y="-31" width="60" height="60" rx="8" fill={face} stroke={black}/>
        {[[0,0],[-16,-16],[16,-16],[-16,16],[16,16]].map(([x,y], i) =>
          <g key={i} transform={`translate(${x} ${y})`}>
            <circle r="6" fill={black} stroke={white} strokeOpacity=".8"/>
            <circle cy="-1" r="5.8" fill={black}/>
            <path d="M-3 1Q0 5 3 1" stroke={color} opacity=".6"/>
          </g>)}
        <path d="M-29-6V-22Q-29-30-21-30H21Q29-30 29-22V-16Q4-2-29-6Z" fill={glass} opacity=".7"/>
      </g>}
      {icon === "raster" && <g transform="rotate(-7)">
        <rect x="-54" y="-41" width="103" height="88" rx="10" fill={black} stroke="#000" strokeWidth="3"/>
        <rect x="-54" y="-46" width="103" height="89" rx="10" fill={metal} stroke={white}/>
        <rect x="-48" y="-40" width="91" height="74" rx="5" fill={shade} stroke={black} strokeWidth="2"/>
        <circle cx="14" cy="-17" r="11" fill={bead} stroke={white}/>
        <path d="M-48 12-23-14 1 10 16-4 43 17V31H-48Z" fill={color}/>
        <path d="M-48 12-23-14-9 0-19-4-23 0-26-4Z" fill="white"/>
        <path d="M-23-14 2 10 16-4-6 32H-12Z" fill={black} opacity=".48"/>
        <path d="M-48 17Q-16 8 5 16T43 16V33H-48Z" fill={shade}/>
        <path d="M-46-38H41V-29Q4-3-46-6Z" fill={glass} opacity=".7"/>
        <path d="M-43 36H40" stroke={white}/>
        <g transform="rotate(7 35 16)">
          {[[13,9,17],[34,10,16],[55,6,12],[13,30,16],[34,30,14],[54,24,9],[49,42,7],[58,-10,7]].map(([x,y,w],i)=>
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect width={w} height={w} y="2" rx="2" fill={black} stroke={black} strokeWidth="2"/>
              <rect width={w} height={w} rx="2" fill={face} stroke={edge}/>
            </g>)}
        </g>
      </g>}
      {icon === "layers" && [24,0,-24].map((y,i)=>
        <g key={y} transform={`translate(0 ${y})`}>
          <path d="M-58 0V9Q-58 11-54 13L-4 36Q0 38 4 36L54 13Q58 11 58 9V0Z" fill={paint("barrel")} stroke={black} strokeWidth="2"/>
          <path d="M0 29V36L55 12 58 8V0Z" fill={black} opacity=".48"/>
          <path d="M-55-3-5-27Q0-29 5-27L55-3Q61 0 55 3L5 27Q0 29-5 27L-55 3Q-61 0-55-3Z" fill={i===2 ? face : shade} stroke={edge} strokeWidth="2"/>
          <path d="M-54 0-2-25Q0-26 2-25L20-17-26 12Z" fill={glass} opacity=".6"/>
          <path d="M-52 5-4 28H4L52 5" stroke={white} opacity=".8"/>
          {i===2 && <g fill={black} stroke={black} strokeWidth="2">
            <path d="M-25 6Q-21-11 0-11T25 6Z M-13-8-19-15M13-8 19-15"/>
            <path d="M-11-1h1m20 0h1" stroke={color} strokeWidth="3.5"/>
          </g>}
        </g>)}
      {icon === "event" && <>
        {[0,60,120,180,240,300].map((angle) =>
          <g key={angle} transform={`rotate(${angle})`}>
            <rect x="-4" y="-51" width="8" height="29" rx="3" stroke={black} fill={paint("barrel")}/>
            <g transform={`translate(0 -54) rotate(${-angle})`}>
              <circle r="12" fill={metal} stroke={black}/><circle r="9" fill={bead} stroke={black}/>
              <ellipse cy="-4" rx="5" ry="2.6" fill={white} opacity=".65"/>
            </g>
          </g>)}
        <circle cy="2" r="34" fill={black} stroke={black} strokeWidth="3"/>
        <circle r="34" fill={metal} stroke={edge} strokeWidth="2"/>
        <circle r="29" fill={shade} stroke={black} strokeWidth="2"/>
        <path d="M9-24-17 4H-3L-8 24 17-5H4Z" fill={white} stroke={color} strokeWidth="2"/>
        <path d="M-26-6A27 27 0 0 1 26-6Q0 7-26-6Z" fill={glass} opacity=".8"/>
      </>}
      {icon === "db" && <>
        {[23,-6,-35].map(y=>
          <g key={y} transform={`translate(0 ${y})`}>
            <ellipse rx="41" ry="15" cy="23" fill={black} stroke={black} strokeWidth="3"/>
            <path d="M-46 0V17A46 16 0 0 0 46 17V0" fill={paint("barrel")} stroke={black} strokeWidth="2"/>
            <path d="M-45 16A45 15 0 0 0 45 16" stroke={edge}/>
            <ellipse rx="46" ry="16" fill={metal} stroke={white}/>
            <ellipse rx="40" ry="12" fill={shade} stroke={black}/>
            <ellipse rx="38" ry="10.5" fill={face}/>
            <rect x="-32" y="16" rx="3" width="17" height="7" fill={black} transform="rotate(12 -32 16)"/>
            <circle cx="-28" cy="20" r="2" fill={bead}/><circle cx="-21" cy="21.5" r="2" fill={color}/>
          </g>)}
      </>}
      {icon === "cube" && <>
        <path d="M0-59 54-30V30L0 59-54 30V-30Z" fill={face} stroke={black} strokeWidth="3"/>
        <path d="M-54-30 0 0 54-30 0-59Z" fill={face} stroke={edge}/>
        <path d="M0 0 54-30V30L0 59Z" fill={shade} stroke={black}/>
        <path d="M-54-30 0 0V59L-54 30Z" fill={color} stroke={edge}/>
        <path d="M-50-24-5 2V50L-50 27Z M6 3 50-22V26L6 51Z" fill={black} opacity=".19"/>
        {[-1,1].map(n=><g key={n} transform={`scale(${n} 1)`}>
          <path d="M-27-44 26-15V44" stroke={black} strokeWidth="12"/>
          <path d="M-27-44 26-15V44" stroke={metal} strokeWidth="9"/>
          <path d="M-30-41 23-12V45" stroke={white}/>
        </g>)}
        <path d="M-53-30 0 0 53-30M0 0V58" stroke={edge} strokeWidth="2"/>
      </>}
      {icon === "gear" && <>
        <path d={cog} transform="translate(1 4)" stroke={black} fill={black} strokeWidth="3"/>
        <path d={cog} fill={metal} stroke={edge} strokeWidth="2"/>
        <circle r="43" fill={shade} stroke={black} strokeWidth="2"/>
        <circle r="38" fill={bead} stroke={edge} strokeWidth="2"/>
        <path d="M-26 2-21-3-15-16H15L21-3 26 2V16H19V12H-19V16H-26Z" fill={black}/>
        <path d="M-17-2-12-12H12L17-2Z" fill={glass}/>
        <path d="M-19 5h5m28 0h5" stroke={white} strokeWidth="4"/>
        <path d="M-34-10A36 36 0 0 1 34-10Q0 0-34-10Z" fill={glass} opacity=".7"/>
      </>}
      {icon === "terminal" && <>
        <rect x="-61" y="-42" width="122" height="93" rx="11" fill={black} stroke={black} strokeWidth="2"/>
        <rect x="-61" y="-47" width="122" height="93" rx="11" fill={metal} stroke={white}/>
        <rect x="-55" y="-28" width="110" height="68" rx="6" fill={black} stroke={steel} strokeWidth="2"/>
        {[-49,-37,-25].map(x=><circle key={x} cx={x} cy="-37" r="4" stroke={steel} fill={bead}/>)}
        <path d="M-32 -11-10 6-32 23M5 23H33" stroke={color} strokeWidth="10" opacity=".18"/>
        <path d="M-32 -11-10 6-32 23M5 23H33" stroke={color} strokeWidth="5"/>
        <path d="M-53-23Q-53-26-49-26H50Q53-26 53-23V-16Q11 5-53 7Z" fill={glass} opacity=".45"/>
      </>}
      {icon === "file" && <g transform="rotate(6)">
        <path d="M-42-56H13L42-27V58H-42Z" stroke={black} fill={black} strokeWidth="4"/>
        <path d="M-42-56H13L42-27V54H-42Z" fill={face} stroke={edge} strokeWidth="2"/>
        <path d="M13-56V-27H42Z" fill={metal} stroke={white}/>
        <path d="M-28-34H0M-28-28H-10" stroke={black} opacity=".5" strokeWidth="2"/>
        {[-9,12,33].map(y=><g key={y} transform={`translate(0 ${y})`}>
          <rect x="-28" y="-3" width="56" height="7" rx="3" fill={black} stroke={edge}/>
          <circle cx={y===12 ? 14 : -11} cy="1" r="8" fill={metal} stroke={black}/>
          <circle cx={y===12 ? 14 : -11} r="4" fill={bead} stroke={steel}/>
        </g>)}
      </g>}
    </g>
  );
}
