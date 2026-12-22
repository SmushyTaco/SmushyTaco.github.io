import Relief from "./Relief";
import type { Project } from "../projects";

export default function Emblem({ icon }: { icon: Project["icon"] }) {
  return (
    <svg
      viewBox="0 0 340 168"
      fill="none"
      aria-hidden="true"
      className="emblem"
    >
      <defs>
        <linearGradient id={"g" + icon} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".62" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".06" />
        </linearGradient>
      </defs>
      <g
        className="drawing"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
        strokeLinecap="round"
        transform="translate(170 85)"
      >
        <g opacity=".29" strokeDasharray="3 5">
          <path d="M-148 74 148 -74M-148 -74 148 74M0 -83V83" />
          <circle r="71" />
          <circle r="88" />
        </g>
        {[-1, 1].map((n) => (
          <g key={n} transform={"scale(" + n + " 1)"} opacity=".7">
            <path d="M82 0h6m-3 -3v6M109 31h6m-3 -3v6M65-44h4m-2-2v4" />
            <circle cx="123" cy="-17" r="1" />
          </g>
        ))}
        <g fill={"url(#g" + icon + ")"}>
          {icon === "silicon" && (
            <>
              {[0, 90, 180, 270].map((angle) => (
                <g key={angle} transform={`rotate(${angle})`}>
                  {[-30, -15, 0, 15, 30].map((x) => (
                    <rect key={x} x={x - 3} y="-56" width="6" height="13" rx="1.5" />
                  ))}
                </g>
              ))}
              <path d="M-43-30-30-43H36Q43-43 43-36V36Q43 43 36 43H-36Q-43 43-43 36Z" />
              <rect x="-31" y="-31" width="62" height="62" rx="8" />
              <g fill="currentColor" stroke="none">
                <circle cx="-16" cy="-16" r="5.5" />
                <circle cx="16" cy="-16" r="5.5" />
                <circle r="5.5" />
                <circle cx="-16" cy="16" r="5.5" />
                <circle cx="16" cy="16" r="5.5" />
              </g>
            </>
          )}
          {icon === "raster" && (
            <>
              <path d="M49-12V-34Q49-43 40-43H-43Q-53-43-53-33V32Q-53 42-43 42H5V30H20V16H35V2H49Z" />
              <path d="M-53 23-21-9 1 13M-28 42 14 0 30 16" />
              <circle cx="9" cy="-20" r="8" />
              <g fill="currentColor" stroke="none">
                <rect x="10" y="34" width="10" height="10" rx="1" opacity=".85" />
                <rect x="25" y="21" width="10" height="10" rx="1" opacity=".68" />
                <rect x="41" y="8" width="9" height="9" rx="1" opacity=".92" />
                <rect x="29" y="39" width="8" height="8" rx="1" opacity=".5" />
                <rect x="46" y="27" width="7" height="7" rx="1" opacity=".8" />
                <rect x="60" y="12" width="5" height="5" rx="1" opacity=".46" />
                <rect x="52" y="44" width="4" height="4" rx="1" />
              </g>
            </>
          )}
          {icon === "layers" &&
            [24, 0, -24].map((y) => (
              <g key={y} transform={"translate(0 " + y + ")"}>
                <path d="m-55 0v7L0 35 55 7V0" />
                <path d="M-55 0 0 -28 55 0 0 28Z" />
                {y === -24 && (
                  <path
                    d="M-26 1q26-25 52 0L0 14Z M-18 -5l-6 -6m42 6 6-6 M-10 0h1m18 0h1"
                    strokeWidth="2.3"
                  />
                )}
              </g>
            ))}
          {icon === "event" && (
            <>
              {[0, 60, 120, 180, 240, 300].map((n, i) => (
                <g key={n} transform={"rotate(" + n + ")"}>
                  <path d="M0-23V-46 M6-40 0-46 -6-40" />
                  <circle cy="-55" r="8" />
                  <circle
                    cy="-55"
                    r="3"
                    fill="currentColor"
                    opacity={i % 2 ? .8 : .35}
                  />
                </g>
              ))}
              <circle r="23" />
              <path d="M4-15-11 3h9l-2 12L11-3H1Z" fill="currentColor" />
            </>
          )}
          {icon === "db" &&
            [17, -10, -37].map((y) => (
              <g key={y} transform={"translate(0 " + y + ")"}>
                <path d="M-44 0v20a44 16 0 0 0 88 0V0" />
                <ellipse rx="44" ry="16" />
                <path d="M-34 16l5 2m4 1.5 2 .5" strokeWidth="3" />
              </g>
            ))}
          {icon === "cube" && (
            <>
              {[-22, 22].map((x) => (
                <path
                  key={x}
                  d={`M${x} -18l44 22v35l-44-22z`}
                  transform="translate(-22)"
                />
              ))}
              <path d="M0-55 51-28V29L0 55-51 29V-28ZM-51-28 0 0 51-28M0 0V55M-26-42 25-14V42M26-42-25-14V42" />
            </>
          )}
          {icon === "gear" && (
            <>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => (
                <path
                  key={n}
                  transform={"rotate(" + n * 45 + ")"}
                  d="M-14-38-10-54H10L14-38"
                />
              ))}
              <circle r="41" />
              <circle r="26" />
              <path d="m-19 4 7-13h24L19 4v7h-38ZM-17 1H17M-11 6h3m16 0h3" />
            </>
          )}
          {icon === "terminal" && (
            <>
              <rect x="-53" y="-40" width="106" height="80" rx="9" />
              <path
                d="M-53-20H53M-40-30h1m7 0h1m7 0h1M-26-4l15 13-15 13M1 22h23"
                strokeWidth="3"
              />
            </>
          )}
          {icon === "file" && (
            <>
              <path d="M-37-49H13l24 24v74h-74ZM13-49v24h24" />
              {[-10, 9, 28].map((y) => (
                <g key={y}>
                  <path d={"M-21 " + y + "h42"} />
                  <circle
                    cx={y === 9 ? 9 : -9}
                    cy={y}
                    r="4"
                    fill="currentColor"
                  />
                </g>
              ))}
            </>
          )}
        </g>
      </g>
      <Relief icon={icon} />
    </svg>
  );
}
