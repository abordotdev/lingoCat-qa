/**
 * Everything the cat can wear, drawn in the cat's own coordinate space.
 *
 * These used to be empty `<i>` and `<b>` elements shaped by about a hundred CSS rules spread through
 * features.css, each one nudged into place by hand against a photograph. Every time one was fixed
 * another drifted, and several never read as the thing they were meant to be - the scarf hung in front
 * of the chest like a red brick, the party hat floated above the head in three pieces.
 *
 * Each accessory is one SVG on a 230x230 viewBox, which is exactly the size of the cat's picture, so a
 * crown is drawn where the head actually is rather than positioned near it afterwards. The points come
 * off a measured grid laid over `cat.png`:
 *
 *   ear tips (38, 9) and (164, 10)      dome of the head y 26, spanning x 45-165
 *   eyes (79, 78) and (138, 78)         nose (107, 87)      chin y 104
 *   sides of the head x 53-176          neck and top of the chest y 110
 *
 * The wrapper keeps the class and the test id each accessory had, so nothing outside this file needs to
 * know the drawings changed.
 */

const SHADOW = 'drop-shadow(0 2px 2px rgba(74, 68, 83, 0.28))'

/**
 * The point every fit turns and scales about: the middle of the head, between the eyes at y 78 and the
 * dome at y 26. Scaling about the drawing's own origin instead would slide a hat off the head as it
 * grew, which is the whole reason these numbers were unusable before.
 */
const HEAD = { x: 107, y: 60 }

/**
 * Final placement of each accessory, tuned by eye against the real cat picture rather than derived.
 * `k` scales both ways, `w` widens or narrows on top of that (a jumper needs a waist, a hat does not),
 * `x`/`y` nudge in the cat's own pixels (y grows downwards, so a positive y sits lower), and `rot`
 * tilts in degrees. Every drawing below is written at its natural size and position; this table is the
 * one place that moves it, so a piece can be re-tuned without touching a single path.
 *
 * The autumn set below the rule was measured the same way against the same picture, in the fitting
 * room, before any of it was drawn. So each of those drawings is written at its natural size and the
 * numbers place it - not the other way round.
 */
const FIT: Record<string, { k: number; w?: number; x: number; y: number; rot: number }> = {
  crown: { k: 1.02, x: 0, y: 2, rot: 5 },
  bow: { k: 1.25, x: -50, y: 0, rot: 6 },
  glasses: { k: 0.87, x: 0, y: 1, rot: 7 },
  hat: { k: 1.11, x: 0, y: 8, rot: 12 },
  cap: { k: 1.16, x: 0, y: 18, rot: 11 },
  scarf: { k: 1.0, x: -4, y: 19, rot: 4 },
  party: { k: 1.11, x: 5, y: 2, rot: -2 },
  headphones: { k: 1.01, x: -4, y: 5, rot: 8 },
  sunglasses: { k: 1.0, x: 3, y: 0, rot: 3 },
  'flower-crown': { k: 1.19, x: 0, y: 16, rot: 1 },
  eyepatch: { k: 1.05, x: 1, y: 0, rot: 5 },
  cape: { k: 1.0, x: 5, y: 0, rot: 3 },

  /*
   * The autumn set, won on the trail rather than bought. Every one of these twelve was fitted by the
   * owner in a fitting-room tool on the tablet the app is actually used on, and pasted back whole.
   */
  a_witch: { k: 1.2, w: 1.0, x: 0, y: 0, rot: 5 },
  a_collar: { k: 0.9, w: 1.03, x: -7, y: 17, rot: 2 },
  a_tailbow: { k: 1.09, w: 1.0, x: -11, y: 2, rot: 0 },
  a_mittens: { k: 1.0, w: 1.07, x: 0, y: -4, rot: 0 },
  a_jumper: { k: 1.03, w: 1.2, x: -2, y: 9, rot: 4 },
  a_crown: { k: 1.01, w: 1.0, x: 0, y: 0, rot: 8 },
  a_wreath: { k: 1.24, w: 1.0, x: 0, y: 21, rot: 2 },
  a_bobble: { k: 0.97, w: 1.12, x: 0, y: 14, rot: 7 },
  a_earmuffs: { k: 1.25, w: 0.97, x: 0, y: 15, rot: 10 },
  a_band: { k: 1.0, w: 1.1, x: -2, y: 12, rot: 8 },
  a_dots: { k: 1.0, w: 1.11, x: -3, y: 11, rot: 6 },
  a_rowan: { k: 1.12, w: 1.08, x: 0, y: 14, rot: 8 },
}

/*
 * Ramka miniaturki: wycinek kwadratu 230, w którym naprawdę leży dana rzecz.
 *
 * Szafa pokazywała emoji, bo rysunek żyje we współrzędnych kota - korona siedzi u góry, sweter na
 * dole, a w małym kwadraciku wychodziła z tego przesunięta plamka. Emoji też nie działały: dla
 * czapki z pomponem nie ma emoji czapki z pomponem, więc szedł najpierw płatek śniegu, potem
 * kapelusz. Zamiast szukać dalej, miniaturka pokazuje ten sam rysunek, tylko obcięty do siebie.
 * Liczby są zmierzone przez getBBox na gotowym rysunku, tak jak liczby w FIT są zmierzone
 * w przymierzalni - i tak samo trzeba je poprawić, kiedy rysunek się zmieni.
 */
const THUMB: Record<string, string> = {
  a_wreath: '17 -50 193 193',
  a_bobble: '33 -59 166 166',
  a_crown: '51 -35 128 128',
  a_earmuffs: '-7 -57 240 240',
  a_jumper: '15 78 175 175',
  a_band: '24 -34 164 164',
  a_dots: '34 -31 152 152',
  a_rowan: '29 -39 174 174',
  a_witch: '17 -94 198 198',
  a_collar: '36 85 129 129',
  a_tailbow: '161 112 69 69',
  a_mittens: '63 171 80 80',
}

/** Nothing for an accessory with no entry, and nothing when every number is a no-op. */
function fitTransform(id: string) {
  const fit = FIT[id]
  if (!fit) return undefined
  const wide = fit.w ?? 1
  if (fit.k === 1 && wide === 1 && fit.x === 0 && fit.y === 0 && fit.rot === 0) return undefined
  const scale = `scale(${(fit.k * wide).toFixed(3)} ${fit.k.toFixed(3)})`
  return `translate(${fit.x} ${fit.y}) rotate(${fit.rot} ${HEAD.x} ${HEAD.y}) translate(${HEAD.x} ${HEAD.y}) ${scale} translate(${-HEAD.x} ${-HEAD.y})`
}

function Piece({ id, children, behind, thumb }: { id: string; children: React.ReactNode; behind?: boolean; thumb?: boolean }) {
  const transform = fitTransform(id)
  const drawing = transform ? <g transform={transform}>{children}</g> : children
  /* Osobne data-testid, bo miniaturka i rzecz na kocie mogą stać na ekranie naraz. */
  if (thumb)
    return (
      <span data-testid={`thumb-${id}`} className="drawn-thumb">
        <svg viewBox={THUMB[id] ?? '0 0 230 230'} aria-hidden="true">
          {drawing}
        </svg>
      </span>
    )
  return (
    <span data-testid={`accessory-${id}`} className={`drawn-accessory drawn-${id}${behind ? ' drawn-behind' : ''}`}>
      <svg viewBox="0 0 230 230" style={{ filter: SHADOW }} aria-hidden="true">
        {transform ? <g transform={transform}>{children}</g> : children}
      </svg>
    </span>
  )
}

/* Four points and a band, sitting on the dome rather than hovering over it. */
const Crown = (
  <>
    <path d="M60 36V14l17 13 16-20 14 18 15-19 15 21 18-13v22z" fill="#f7ce5b" stroke="#d29a20" strokeWidth="3.5" strokeLinejoin="round" />
    <rect x="58" y="33" width="97" height="13" rx="6" fill="#f0b93c" stroke="#d29a20" strokeWidth="3" />
    <circle cx="77" cy="40" r="4" fill="#e2685c" />
    <circle cx="107" cy="40" r="4" fill="#5aa9e6" />
    <circle cx="137" cy="40" r="4" fill="#6cb26a" />
  </>
)

/*
 * Round lenses on the eyes, light enough to see them through. Both arms leave at the same angle and
 * the highlights mirror each other - when they did not, the whole pair read as crooked even though the
 * lenses were level.
 */
const Glasses = (
  <>
    <path d="M54 74 36 65M164 74l18-9" stroke="#4a4453" strokeWidth="6" strokeLinecap="round" fill="none" />
    <circle cx="79" cy="78" r="25" fill="#d9edfa" fillOpacity="0.42" stroke="#4a4453" strokeWidth="6" />
    <circle cx="138" cy="78" r="25" fill="#d9edfa" fillOpacity="0.42" stroke="#4a4453" strokeWidth="6" />
    <path d="M104 74q9-7 9 0" stroke="#4a4453" strokeWidth="6" fill="none" strokeLinecap="round" />
    <path d="M68 66q7-7 15-5" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.85" />
    <path d="M149 66q-7-7-15-5" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.85" />
  </>
)

/* Tied at the base of the right ear, where a bow on a cat actually goes. */
const Bow = (
  <>
    <path d="M148 30q-22-16-24 3t24 5z" fill="#ec5f8a" stroke="#c53c68" strokeWidth="3" strokeLinejoin="round" />
    <path d="M155 30q22-16 24 3t-24 5z" fill="#ec5f8a" stroke="#c53c68" strokeWidth="3" strokeLinejoin="round" />
    <circle cx="151" cy="34" r="8" fill="#f47fa3" stroke="#c53c68" strokeWidth="3" />
  </>
)

/* A brim wide enough to read as a hat and a crown that stays inside the picture. */
const TopHat = (
  <>
    <rect x="46" y="28" width="128" height="12" rx="6" fill="#3b3450" />
    <path d="M72 30V8a6 6 0 0 1 6-6h64a6 6 0 0 1 6 6v22z" fill="#4b4368" />
    <rect x="72" y="16" width="76" height="10" fill="#7b6fa8" />
  </>
)

/* Baseball cap: dome over the head, peak out to the right so it never covers an eye. */
const Cap = (
  <>
    <path d="M110 4c26 0 45 12 45 30H65C65 16 84 4 110 4z" fill="#4472c4" />
    <path d="M152 30q30 2 30 12H150z" fill="#3861ad" />
    <path d="M110 4v30" stroke="#3861ad" strokeWidth="3" />
    <circle cx="110" cy="7" r="6" fill="#3861ad" />
  </>
)

/* Around the neck, not in front of the chest, with one end hanging down the side. */
const Scarf = (
  <>
    <path d="M56 108q54 26 116 0 6 14-2 22-56 22-112 0-8-8-2-22z" fill="#e2685c" stroke="#c04a3f" strokeWidth="3" strokeLinejoin="round" />
    <path d="M146 128q14 4 12 26t-16 24l-22-6q16-16 18-44z" fill="#e2685c" stroke="#c04a3f" strokeWidth="3" strokeLinejoin="round" />
    <path d="M70 120q40 14 88 0" stroke="#f19489" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M132 160q10 6 16 4" stroke="#f19489" strokeWidth="5" fill="none" strokeLinecap="round" />
  </>
)

/*
 * The first one stood upright but parked to the right of the head, which reads as crooked rather than
 * jaunty. This one is built centred on the head and then tilted as a whole, so the lean is obviously
 * on purpose and the hat still sits on the dome.
 */
const PartyHat = (
  <g transform="rotate(15 110 32)">
    <path d="M110 -18 80 32h60z" fill="#7263d7" stroke="#5b4dc0" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M102 0h16l-5 11h-16zM91 16h30l-5 11h-30z" fill="#f7ce5b" />
    <ellipse cx="110" cy="32" rx="32" ry="7" fill="#5b4dc0" />
    <circle cx="110" cy="-18" r="9" fill="#f7ce5b" stroke="#d29a20" strokeWidth="3" />
  </g>
)

/* The band follows the dome and the cups sit beside the head, not on top of the ears. */
const Headphones = (
  <>
    <path d="M40 86C40 34 70 12 110 12s70 22 70 74" fill="none" stroke="#4a4453" strokeWidth="13" strokeLinecap="round" />
    <path d="M46 84C46 40 74 20 110 20" fill="none" stroke="#6f6784" strokeWidth="5" strokeLinecap="round" />
    <rect x="26" y="62" width="30" height="46" rx="15" fill="#7263d7" stroke="#4a4453" strokeWidth="4" />
    <rect x="164" y="62" width="30" height="46" rx="15" fill="#7263d7" stroke="#4a4453" strokeWidth="4" />
    <rect x="34" y="70" width="14" height="30" rx="7" fill="#a79bea" />
    <rect x="172" y="70" width="14" height="30" rx="7" fill="#a79bea" />
  </>
)

/* Dark lenses in a chunky frame - a different shape from the reading glasses, not just a darker fill. */
const LENS = 'M55 57h48l-3 27q-1 10-11 10H69q-10 0-12-10z'
const Sunglasses = (
  <g transform="translate(-5 0)">
    <g fill="#3b3450" stroke="#2f2b3d" strokeWidth="4" strokeLinejoin="round">
      <path d={LENS} />
      <path d={LENS} transform="translate(217,0) scale(-1,1)" />
    </g>
    <path d="M103 62h11" stroke="#2f2b3d" strokeWidth="6" strokeLinecap="round" />
    <g stroke="#7f8ba3" strokeWidth="5" strokeLinecap="round" opacity="0.8">
      <path d="M64 66l15 13" />
      <path d="M64 66l15 13" transform="translate(217,0) scale(-1,1)" />
    </g>
  </g>
)

/* A ring of little flowers following the dome, so it reads as a wreath and not a painted stripe. */
const FlowerCrown = (
  <>
    <path d="M56 40q52-30 106 6" fill="none" stroke="#6cb26a" strokeWidth="7" strokeLinecap="round" />
    {[
      { x: 60, y: 36, c: '#f7ce5b' },
      { x: 82, y: 22, c: '#ef9bbd' },
      { x: 110, y: 15, c: '#fbfbf8' },
      { x: 136, y: 26, c: '#a79bea' },
      { x: 156, y: 43, c: '#f28f7a' },
    ].map(flower => (
      <g key={flower.x}>
        {[0, 72, 144, 216, 288].map(angle => (
          <ellipse
            key={angle}
            cx={flower.x}
            cy={flower.y - 7}
            rx="4.6"
            ry="7"
            fill={flower.c}
            stroke="#00000018"
            strokeWidth="1"
            transform={`rotate(${angle} ${flower.x} ${flower.y})`}
          />
        ))}
        <circle cx={flower.x} cy={flower.y} r="3.6" fill="#f7ce5b" stroke="#d29a20" strokeWidth="1.5" />
      </g>
    ))}
  </>
)

/*
 * Written in the cat's coordinates outright, with no wrapping transforms. An earlier version was a
 * shape drawn in one place and then shifted and scaled twice over, and by then nothing said what y the
 * collar actually landed on - which is how it ended up across the face without anyone being able to
 * point at the number responsible.
 *
 * It took three goes to place, and the useful part is the two that were wrong. At y 118 the collar cut
 * across the cheek fur, which reaches 130. At 140 it was too low - past the chin and down on the chest,
 * so the cat looked like it was wearing a bib. It belongs at 128, in the notch under the chin: a collar
 * sits in FRONT of the chin, not below where the fur ends, which is the reading that produced 140.
 *
 * Panels fall from 136 to the floor at 230. One is drawn and mirrored about x 110, the middle of the
 * cat's face, so the pair cannot drift apart when one of them is tuned.
 */
const CAPE_PANEL = 'M42 140C34 164 16 186 8 204q16 6 32 2C42 186 48 164 56 143Z'
/* Shared, not typed twice: as two literals the creases drifted apart and the right one ended up outside its panel. */
const CAPE_FOLD = 'M36 166q-7 15-10 28'
const Cape = (
  <>
    <g fill="#c9354b" stroke="#96223a" strokeWidth="4" strokeLinejoin="round">
      <path d={CAPE_PANEL} />
      <path d={CAPE_PANEL} transform="translate(204,0) scale(-1,1)" />
    </g>
    <g fill="none" stroke="#e2685c" strokeWidth="4.5" strokeLinecap="round" opacity="0.7">
      <path d={CAPE_FOLD} />
      <path d={CAPE_FOLD} transform="translate(204,0) scale(-1,1)" />
    </g>
    <path
      d="M42 128q60 15 120 0q5 8 3 12q-65 17-126 0q-2-5 3-12z"
      fill="#f2c14e"
      stroke="#c99a24"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    <circle cx="102" cy="135" r="4.5" fill="#f7ce5b" stroke="#c99a24" strokeWidth="2.5" />
  </>
)

/* A patch over one eye, on a strap that runs to the far ear. */
const EyePatch = (
  <>
    <path d="M62 64 46 56M98 64l28-15" stroke="#2f2b3d" strokeWidth="5" strokeLinecap="round" fill="none" />
    <rect x="60" y="62" width="38" height="33" rx="8" fill="#2f2b3d" />
    <rect x="66" y="68" width="26" height="21" rx="5" fill="#443d57" />
  </>
)

/*
 * The autumn set. Eight of these are handed out by the trail, one per stop, and the last three come
 * together for finishing it - none of them is for sale, so none is drawn with a price in mind.
 *
 * Four shapes repeat across the set, so each is written once and placed by transform. A wreath needs
 * seven identical leaves and a pair of earmuffs two identical pumpkins; typed out separately they
 * drift apart the first time one of them is tuned, which is exactly what happened to the old cape.
 */
const LEAF = 'M0 9C0-1 12-8 25-5c2 12-11 21-25 14z'
const LEAF_VEIN = 'M2 10C10 6 18 1 23-3'
const Leaf = ({ x, y, r, s = 1, fill, edge }: { x: number; y: number; r: number; s?: number; fill: string; edge: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <path d={LEAF} fill={fill} stroke={edge} strokeWidth="3" strokeLinejoin="round" />
    <path d={LEAF_VEIN} stroke={edge} strokeWidth="2.2" fill="none" strokeLinecap="round" />
  </g>
)

const Acorn = ({
  x,
  y,
  s = 1,
  nut = '#c98f4e',
  cap = '#7d4a26',
  edge = '#7d4a26',
}: {
  x: number
  y: number
  s?: number
  nut?: string
  cap?: string
  edge?: string
}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2" y="-15" width="4" height="9" rx="2" fill={edge} />
    <path d="M-11 0h22v10c0 9-5 15-11 15s-11-6-11-15z" fill={nut} stroke={edge} strokeWidth="3" strokeLinejoin="round" />
    <path d="M-13-2a13 10 0 0 1 26 0 2 2 0 0 1-2 2h-22a2 2 0 0 1-2-2z" fill={cap} />
  </g>
)

const Pumpkin = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-4" y="-28" width="8" height="10" rx="3" fill="#4e8a4c" />
    <ellipse cx="0" cy="0" rx="24" ry="21" fill="#e07b27" stroke="#a8501a" strokeWidth="3.5" />
    <g fill="none" stroke="#a8501a" strokeWidth="3">
      <path d="M-12-17C-16-8-16 8-12 17M0-20v40M12-17C16-8 16 8 12 17" />
    </g>
  </g>
)

const Berries = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#cc2f3e" stroke="#8f1d29" strokeWidth="2">
    <circle cx="0" cy="0" r="5" />
    <circle cx="9" cy="4" r="5" />
    <circle cx="-8" cy="5" r="5" />
    <circle cx="1" cy="10" r="5" />
  </g>
)

/* The dome runs x 45-165 at y 26, so a hairband is an arc that clears it and lands beside both ears. */
const BAND_ARC = 'M50 52C56 8 164 8 170 52'
const BAND_DOTS: [number, number][] = [
  [56, 37],
  [70, 27],
  [90, 21],
  [110, 19],
  [130, 21],
  [150, 27],
  [164, 37],
]
const HairBand = ({ colour, edge, dots }: { colour: string; edge: string; dots?: boolean }) => (
  <>
    <path d={BAND_ARC} fill="none" stroke={edge} strokeWidth="16" strokeLinecap="round" />
    <path d={BAND_ARC} fill="none" stroke={colour} strokeWidth="11" strokeLinecap="round" />
    {dots && (
      <g fill="#ffffff">
        {BAND_DOTS.map(([x, y]) => (
          <circle cx={x} cy={y} r="3.4" key={`${x}-${y}`} />
        ))}
      </g>
    )}
  </>
)

/** Five petals round a middle: small enough that three of them tuck between the wreath's leaves. */
const Flower = ({ x, y, s = 1, petal, middle }: { x: number; y: number; s?: number; petal: string; middle: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <g fill={petal}>
      <ellipse cx="0" cy="-7" rx="4.6" ry="5.6" />
      <ellipse cx="6.7" cy="-2.2" rx="4.6" ry="5.6" transform="rotate(72 6.7 -2.2)" />
      <ellipse cx="4.1" cy="5.7" rx="4.6" ry="5.6" transform="rotate(144 4.1 5.7)" />
      <ellipse cx="-4.1" cy="5.7" rx="4.6" ry="5.6" transform="rotate(216 -4.1 5.7)" />
      <ellipse cx="-6.7" cy="-2.2" rx="4.6" ry="5.6" transform="rotate(288 -6.7 -2.2)" />
    </g>
    <circle r="3.4" fill={middle} />
  </g>
)

/*
 * Leaves alone read as a garden wreath, which is not what was wanted here. Three little flowers, a
 * softer palette - rose, cream and gold instead of rust and brown - and a ribbon at the side turn the
 * same seven leaves into something a child would call pretty.
 */
const LeafWreath = (
  <>
    <path d="M56 46q54-40 110 0" fill="none" stroke="#a8846a" strokeWidth="6" strokeLinecap="round" />
    <Leaf x={58} y={44} r={165} s={0.58} fill="#e8a06b" edge="#c47a45" />
    <Leaf x={76} y={33} r={205} s={0.54} fill="#f2c96b" edge="#cfa03c" />
    <Leaf x={93} y={28} r={240} s={0.58} fill="#e08a86" edge="#bd6360" />
    <Leaf x={110} y={26} r={270} s={0.6} fill="#f2c96b" edge="#cfa03c" />
    <Leaf x={128} y={28} r={300} s={0.58} fill="#e8a06b" edge="#c47a45" />
    <Leaf x={146} y={33} r={335} s={0.54} fill="#e08a86" edge="#bd6360" />
    <Leaf x={164} y={44} r={15} s={0.58} fill="#f2c96b" edge="#cfa03c" />
    <Flower x={84} y={31} s={0.9} petal="#fdf3e4" middle="#f0b93c" />
    <Flower x={110} y={22} s={1.05} petal="#f7bcd0" middle="#f0b93c" />
    <Flower x={137} y={31} s={0.9} petal="#fdf3e4" middle="#f0b93c" />
    <Flower x={64} y={43} s={0.75} petal="#f7bcd0" middle="#f0b93c" />
    <Flower x={158} y={43} s={0.75} petal="#fdf3e4" middle="#f0b93c" />
  </>
)

/*
 * Knitted hat: the brim is a separate band with ribbing, and the bobble sits above the picture.
 * Dusty rose and cream rather than rust - the rusty version read as a workman's hat next to a cat
 * this soft.
 */
const BobbleHat = (
  <>
    <circle cx="110" cy="-18" r="16" fill="#fdf3e4" />
    <circle cx="104" cy="-24" r="6" fill="#ffffff" />
    <path d="M54 36C54 6 78-12 110-12s56 18 56 48z" fill="#d97a95" />
    <path d="M110-12c-15 0-24 20-24 48H54C54 6 78-12 110-12z" fill="#e8949f" />
    <rect x="46" y="30" width="128" height="20" rx="10" fill="#fdf3e4" />
    <g stroke="#e3cdb4" strokeWidth="3" strokeLinecap="round">
      <path d="M60 34v12M76 34v12M92 34v12M108 34v12M124 34v12M140 34v12M156 34v12" />
    </g>
  </>
)

/*
 * Two goes wrong before this one. First a thick brown strap with acorns balanced on top, which read
 * as a crate; then a thin gold arc with the acorns hanging under it on stems, which read as three
 * acorns pegged to a washing line. The thing that makes it a crown is that the acorns stand ABOVE
 * the band and the band crosses their feet - so they are drawn first and the band goes over them.
 */
const ACORN_ARC = 'M56 48C64 30 156 30 164 48'
const AcornCrown = (
  <>
    <Acorn x={78} y={26} s={0.6} nut="#fdf3e4" cap="#e0b458" edge="#c39a3f" />
    <Acorn x={110} y={19} s={0.74} nut="#fdf3e4" cap="#e0b458" edge="#c39a3f" />
    <Acorn x={142} y={26} s={0.6} nut="#fdf3e4" cap="#e0b458" edge="#c39a3f" />
    <path d={ACORN_ARC} fill="none" stroke="#c39a3f" strokeWidth="8" strokeLinecap="round" />
    <path d={ACORN_ARC} fill="none" stroke="#f2d488" strokeWidth="4" strokeLinecap="round" />
    <g fill="#fdf3e4" stroke="#c39a3f" strokeWidth="1.6">
      <circle cx="94" cy="36" r="3.6" />
      <circle cx="126" cy="36" r="3.6" />
      <circle cx="68" cy="42" r="2.8" />
      <circle cx="152" cy="42" r="2.8" />
    </g>
  </>
)

/* Cups beside the head at x 50 and 170, outside the ears, on a band that arches over the dome. */
const PumpkinEarmuffs = (
  <>
    <path d="M52 56C58 6 162 6 168 56" fill="none" stroke="#8a5a33" strokeWidth="11" strokeLinecap="round" />
    <Pumpkin x={50} y={60} />
    <Pumpkin x={170} y={60} />
  </>
)

/*
 * Trzecie podejście, i pierwsze, które w ogóle mogło zadziałać. Dwa poprzednie miały rękawy i
 * ramiona - a ten kot jest kulą: nie widać ani ramion, ani rąk, przednie łapy schodzą środkiem.
 * Rękaw nie miał się o co oprzeć, więc cokolwiek się z nim robiło, sweter czytał się jak doklejone
 * pudełko i nie dawał się ustawić żadnymi liczbami. Ten idzie po sylwetce ciała, tak jak peleryna:
 * dekolt pod brodą na y 120, dół nad łapami na y 190, boki w obrysie tułowia (x 38-181). Tym, co
 * mówi "sweter", jest splot i ściągacz, nie kształt rękawa.
 */
/*
 * Boki muszą się wybrzuszać. Wersja z prostymi bokami czytała się jak prostokąt naklejony na kota,
 * bo tułów jest okrągły: przy y 120 obrys ma jakieś 66-154, w najszerszym miejscu przy y 165 sięga
 * 45-175, a niżej znowu się zwęża nad łapami. Krzywe idą po tym, prosta linia nie.
 */
const JUMPER_BODY = 'M66 120Q110 138 154 120C170 133 176 158 167 177Q110 197 53 177C44 158 50 133 66 120Z'
const JUMPER_NECK = 'M66 120Q110 138 154 120'
const AutumnJumper = (
  <>
    <path d={JUMPER_BODY} fill="#d98fa8" stroke="#b06885" strokeWidth="3" strokeLinejoin="round" />
    <g fill="none" stroke="#f3d3de" strokeWidth="2.4" strokeLinecap="round">
      <path d="M70 130v30M84 136v32M97 139v33M110 140v34M123 139v33M136 136v32M150 130v30" />
    </g>
    <path d="M51 163Q110 183 169 163l-2 14Q110 197 53 177Z" fill="#c97f99" stroke="#b06885" strokeWidth="2.6" strokeLinejoin="round" />
    <path d={JUMPER_NECK} fill="none" stroke="#c97f99" strokeWidth="9" strokeLinecap="round" />
    <path d={JUMPER_NECK} fill="none" stroke="#e8a9bf" strokeWidth="3" strokeLinecap="round" />
  </>
)

/* A pair: the same arc, one pink with a bow at the ear, one violet in dots. */
const PinkBand = (
  <>
    <HairBand colour="#f08cb4" edge="#c9557f" />
    <path d="M60 40q-18-13-20 2t20 4z" fill="#f08cb4" stroke="#c9557f" strokeWidth="3" strokeLinejoin="round" />
    <path d="M66 40q18-13 20 2t-20 4z" fill="#f08cb4" stroke="#c9557f" strokeWidth="3" strokeLinejoin="round" />
    <circle cx="63" cy="44" r="7" fill="#f8b0cd" stroke="#c9557f" strokeWidth="3" />
  </>
)
const DottedBand = <HairBand colour="#8f5aa8" edge="#5f386f" dots />

/*
 * A witch's hat for a small child, so: violet and rose instead of black, a tip that flops over like
 * a nightcap rather than standing to a point, and a star on the band. The cone is drawn leaning
 * right so the flop reads as weight rather than as a mistake.
 */
const WitchHat = (
  <>
    <path d="M86 44Q98 6 122-24q10-13 18-4Q130 0 134 44Z" fill="#8f6fc0" stroke="#6a4c99" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M86 44Q98 6 122-24q4-5 8-6Q106 6 106 44Z" fill="#a488d1" />
    <ellipse cx="110" cy="46" rx="70" ry="14" fill="#8f6fc0" stroke="#6a4c99" strokeWidth="3.5" />
    <ellipse cx="110" cy="43" rx="70" ry="14" fill="#a488d1" />
    <path d="M84 32q26 9 52 0l2 12q-28 9-56 0z" fill="#f0a5c8" stroke="#cf7ba4" strokeWidth="3" strokeLinejoin="round" />
    <path d="M110 31l3.2 6.6 7.3 1-5.3 5.1 1.3 7.2-6.5-3.4-6.5 3.4 1.3-7.2-5.3-5.1 7.3-1z" fill="#fdf3e4" />
  </>
)

/*
 * A ribbon round the neck with the bow at the front, which is a different thing from the bow tied at
 * one ear that the shop already sells. It sits at y 120 - in the notch under the chin, the same line
 * the cape's collar had to be moved to twice before it stopped cutting across the cheek fur.
 */
const NeckBow = (
  <>
    <path d="M52 116q58 22 116 0l3 14q-60 24-122 0z" fill="#e8869f" stroke="#c95f7c" strokeWidth="3.5" strokeLinejoin="round" />
    <g fill="#f7a8bd" stroke="#c95f7c" strokeWidth="3.5" strokeLinejoin="round">
      <path d="M102 130q-28-16-30 5t30 9z" />
      <path d="M118 130q28-16 30 5t-30 9z" />
    </g>
    <path d="M104 142l-6 22q6 3 12 0z" fill="#e8869f" stroke="#c95f7c" strokeWidth="3" strokeLinejoin="round" />
    <path d="M116 142l6 22q-6 3-12 0z" fill="#e8869f" stroke="#c95f7c" strokeWidth="3" strokeLinejoin="round" />
    <circle cx="110" cy="136" r="10" fill="#f7a8bd" stroke="#c95f7c" strokeWidth="3.5" />
  </>
)

/*
 * On the tail, which curls up on the cat's right and fills roughly x 168-222, y 112-168. Nothing has
 * ever been drawn out there, so the bow is small and sits high on the curl where the tail is thin -
 * lower down it would be swallowed by the stripes.
 */
const TAIL_LOOP = 'M-5-1C-14-11-25-9-25-1s11 10 20 1z'
const TAIL_END = 'M-3 6-11 21c3 2 6 2 8 0z'
const TailBow = (
  <g transform="translate(196 130) rotate(-18)">
    <g fill="#f7a8bd" stroke="#c95f7c" strokeWidth="2.6" strokeLinejoin="round">
      <path d={TAIL_END} />
      <path d={TAIL_END} transform="scale(-1 1)" />
      <path d={TAIL_LOOP} />
      <path d={TAIL_LOOP} transform="scale(-1 1)" />
    </g>
    <circle r="6" fill="#e8869f" stroke="#c95f7c" strokeWidth="2.6" />
  </g>
)

/*
 * Mittens on the two front paws, which sit at the bottom middle of the picture at x 86 and x 120,
 * y about 218 - past the 230 box at the cuff, which the svg allows on purpose. Drawn once and
 * placed twice, so the pair cannot drift.
 */
const Mitten = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 208)`}>
    <path
      d="M-14 6a14 14 0 0 1 28 0v9a7 7 0 0 1-7 7h-14a7 7 0 0 1-7-7z"
      fill="#e8869f"
      stroke="#c95f7c"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <rect x="-16" y="0" width="32" height="10" rx="5" fill="#fdf3e4" stroke="#e3cdb4" strokeWidth="2.5" />
    <circle cx="0" cy="12" r="3.4" fill="#fdf3e4" />
  </g>
)
const PawMittens = (
  <>
    <Mitten x={86} />
    <Mitten x={120} />
  </>
)

/* Rowan: green leaves, because the berries are the red thing here and two reds would fight. */
const RowanWreath = (
  <>
    <path d="M54 48q56-42 112 0" fill="none" stroke="#6b4526" strokeWidth="7" strokeLinecap="round" />
    <Leaf x={70} y={36} r={195} s={0.5} fill="#4e8a4c" edge="#2f5c2e" />
    <Leaf x={92} y={26} r={225} s={0.5} fill="#6cb26a" edge="#2f5c2e" />
    <Leaf x={128} y={26} r={315} s={0.5} fill="#6cb26a" edge="#2f5c2e" />
    <Leaf x={150} y={36} r={345} s={0.5} fill="#4e8a4c" edge="#2f5c2e" />
    <Berries x={62} y={44} />
    <Berries x={110} y={20} />
    <Berries x={158} y={44} />
  </>
)

export function FittedPetAccessory({ id, thumb }: { id: string; thumb?: boolean }) {
  if (id === 'crown')
    return (
      <Piece id="crown" thumb={thumb}>
        {Crown}
      </Piece>
    )
  if (id === 'bow')
    return (
      <Piece id="bow" thumb={thumb}>
        {Bow}
      </Piece>
    )
  if (id === 'glasses')
    return (
      <Piece id="glasses" thumb={thumb}>
        {Glasses}
      </Piece>
    )
  if (id === 'hat')
    return (
      <Piece id="hat" thumb={thumb}>
        {TopHat}
      </Piece>
    )
  if (id === 'cap')
    return (
      <Piece id="cap" thumb={thumb}>
        {Cap}
      </Piece>
    )
  if (id === 'scarf')
    return (
      <Piece id="scarf" thumb={thumb}>
        {Scarf}
      </Piece>
    )
  if (id === 'party')
    return (
      <Piece id="party" thumb={thumb}>
        {PartyHat}
      </Piece>
    )
  if (id === 'headphones')
    return (
      <Piece id="headphones" thumb={thumb}>
        {Headphones}
      </Piece>
    )
  if (id === 'sunglasses')
    return (
      <Piece id="sunglasses" thumb={thumb}>
        {Sunglasses}
      </Piece>
    )
  if (id === 'flower-crown')
    return (
      <Piece id="flower-crown" thumb={thumb}>
        {FlowerCrown}
      </Piece>
    )
  if (id === 'eyepatch')
    return (
      <Piece id="eyepatch" thumb={thumb}>
        {EyePatch}
      </Piece>
    )
  if (id === 'cape')
    return (
      <Piece id="cape" thumb={thumb}>
        {Cape}
      </Piece>
    )
  if (id === 'a_wreath')
    return (
      <Piece id="a_wreath" thumb={thumb}>
        {LeafWreath}
      </Piece>
    )
  if (id === 'a_bobble')
    return (
      <Piece id="a_bobble" thumb={thumb}>
        {BobbleHat}
      </Piece>
    )
  if (id === 'a_crown')
    return (
      <Piece id="a_crown" thumb={thumb}>
        {AcornCrown}
      </Piece>
    )
  if (id === 'a_earmuffs')
    return (
      <Piece id="a_earmuffs" thumb={thumb}>
        {PumpkinEarmuffs}
      </Piece>
    )
  if (id === 'a_jumper')
    return (
      <Piece id="a_jumper" thumb={thumb}>
        {AutumnJumper}
      </Piece>
    )
  if (id === 'a_band')
    return (
      <Piece id="a_band" thumb={thumb}>
        {PinkBand}
      </Piece>
    )
  if (id === 'a_dots')
    return (
      <Piece id="a_dots" thumb={thumb}>
        {DottedBand}
      </Piece>
    )
  if (id === 'a_rowan')
    return (
      <Piece id="a_rowan" thumb={thumb}>
        {RowanWreath}
      </Piece>
    )
  if (id === 'a_witch')
    return (
      <Piece id="a_witch" thumb={thumb}>
        {WitchHat}
      </Piece>
    )
  if (id === 'a_collar')
    return (
      <Piece id="a_collar" thumb={thumb}>
        {NeckBow}
      </Piece>
    )
  if (id === 'a_tailbow')
    return (
      <Piece id="a_tailbow" thumb={thumb}>
        {TailBow}
      </Piece>
    )
  if (id === 'a_mittens')
    return (
      <Piece id="a_mittens" thumb={thumb}>
        {PawMittens}
      </Piece>
    )
  /*
   * The one thing here that is not drawn. A hand-drawn pair was tried twice and neither read as well
   * as the emoji did - the cat is sitting, so most of a wing is behind its body whatever shape it is,
   * and two ready-made feathered wings survive that better than an outline. Placement is in CSS, as
   * it was before, because there is no svg to put them in.
   */
  if (id === 'wings') return <span data-testid="accessory-wings" className="drawn-accessory drawn-behind drawn-wings" aria-hidden="true" />
  // Fur sprays: the marker element is invisible, the colour comes from a CSS filter picked by class.
  if (id.startsWith('color-')) return <span data-testid={`accessory-${id}`} className={`pet-color-marker pet-${id}`} />
  return null
}
