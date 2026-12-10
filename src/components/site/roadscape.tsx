/** Abstract road markings, separate from the source-based Poti route in the hero. */
export function Roadscape() {
  return (
    <div className="poti-roadscape" aria-hidden="true">
      <RoadLines className="roadscape-first" />
      <RoadLines className="roadscape-second" />
    </div>
  );
}

const road = 'M870 -90 V190 Q870 290 770 290 H590 Q430 290 430 450 V550 Q430 700 580 700 H680 Q810 700 810 830 V990 Q810 1120 680 1120 H420 Q290 1120 290 1250 V1320 Q290 1440 410 1440 H550 Q700 1440 700 1590 V1700';

function RoadLines({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 1000 1700" fill="none" focusable="false">
      <path className="roadscape-road" d={road} />
      <path className="roadscape-marking" d={road} />
      <path className="roadscape-side-street" d="M-80 520H430M810 940H1080M-60 1320H290" />
    </svg>
  );
}
