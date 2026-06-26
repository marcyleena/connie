// Living plant visual — grows with repair work
export default function RelationshipPlant({ rel }) {
  if (!rel) return null;

  const conflicts = rel.conflicts || [];
  const resolved = conflicts.filter(id => {
    // We'd need to load each conflict — for the visual, use rel.resolvedCount if available
    return false;
  }).length;

  const badges = rel.badges || [];
  const health = Math.min(100, 20 + badges.length * 15 + (rel.resolvedConflicts || 0) * 10);

  // Stage 0: seedling, 1: sprout, 2: small plant, 3: blooming, 4: full bloom
  const stage = Math.floor(health / 25);

  const plantSvgs = [
    // Stage 0: seed/sprout
    <g key="s0">
      <ellipse cx="60" cy="110" rx="18" ry="6" fill="#2A9D8F" opacity="0.3" />
      <path d="M60 110 Q60 85 60 70" stroke="#2A9D8F" strokeWidth="2" fill="none" />
      <path d="M60 90 Q50 80 45 75" stroke="#3DBDB8" strokeWidth="1.5" fill="none" />
      <ellipse cx="44" cy="74" rx="7" ry="5" fill="#A8DEDE" transform="rotate(-20,44,74)" />
    </g>,
    // Stage 1: small plant
    <g key="s1">
      <ellipse cx="60" cy="115" rx="20" ry="7" fill="#2A9D8F" opacity="0.25" />
      <path d="M60 115 Q60 80 60 55" stroke="#2A9D8F" strokeWidth="2.5" fill="none" />
      <path d="M60 100 Q47 88 42 80" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="40" cy="78" rx="10" ry="7" fill="#A8DEDE" transform="rotate(-25,40,78)" />
      <path d="M60 85 Q73 73 78 65" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="80" cy="63" rx="10" ry="7" fill="#A8DEDE" transform="rotate(25,80,63)" />
    </g>,
    // Stage 2: growing plant
    <g key="s2">
      <ellipse cx="60" cy="118" rx="22" ry="8" fill="#2A9D8F" opacity="0.2" />
      <path d="M60 118 Q58 90 60 45" stroke="#2A9D8F" strokeWidth="3" fill="none" />
      <path d="M60 105 Q44 92 38 82" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="35" cy="79" rx="13" ry="9" fill="#A8DEDE" transform="rotate(-30,35,79)" />
      <path d="M60 88 Q76 75 83 64" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="86" cy="61" rx="13" ry="9" fill="#A8DEDE" transform="rotate(30,86,61)" />
      <path d="M60 68 Q48 55 44 45" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="41" cy="42" rx="11" ry="8" fill="#3DBDB8" transform="rotate(-20,41,42)" />
      <circle cx="60" cy="42" r="8" fill="#E07B54" opacity="0.7" />
    </g>,
    // Stage 3: blooming
    <g key="s3">
      <ellipse cx="60" cy="120" rx="25" ry="9" fill="#2A9D8F" opacity="0.2" />
      <path d="M60 120 Q57 88 60 38" stroke="#2A9D8F" strokeWidth="3" fill="none" />
      <path d="M60 108 Q42 93 35 80" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="32" cy="77" rx="14" ry="10" fill="#A8DEDE" transform="rotate(-35,32,77)" />
      <path d="M60 90 Q78 76 86 63" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="89" cy="60" rx="14" ry="10" fill="#A8DEDE" transform="rotate(35,89,60)" />
      <path d="M60 70 Q46 56 41 44" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="38" cy="40" rx="12" ry="9" fill="#3DBDB8" transform="rotate(-20,38,40)" />
      <path d="M60 70 Q74 56 79 44" stroke="#3DBDB8" strokeWidth="2" fill="none" />
      <ellipse cx="82" cy="40" rx="12" ry="9" fill="#3DBDB8" transform="rotate(20,82,40)" />
      <circle cx="60" cy="38" r="10" fill="#E07B54" opacity="0.8" />
      <circle cx="45" cy="30" r="6" fill="#3DBDB8" opacity="0.6" />
      <circle cx="75" cy="30" r="6" fill="#3DBDB8" opacity="0.6" />
    </g>,
    // Stage 4: full bloom
    <g key="s4">
      <ellipse cx="60" cy="122" rx="28" ry="10" fill="#2A9D8F" opacity="0.2" />
      <path d="M60 122 Q56 86 60 32" stroke="#2A9D8F" strokeWidth="3.5" fill="none" />
      {[[-38,80,-38,77,16,11,-40],[38,80,89,60,16,11,40],[0,65,41,40,14,10,-25],[0,65,79,40,14,10,25],[-20,95,30,82,12,9,-15],[20,95,90,80,12,9,15]].map(([dx,dy,ex,ey,rx,ry,rot],i) => (
        <g key={i}>
          <path d={`M60 ${dy} Q${60+dx} ${dy-10} ${ex} ${ey}`} stroke="#3DBDB8" strokeWidth="2" fill="none" />
          <ellipse cx={ex} cy={ey} rx={rx} ry={ry} fill={i < 4 ? '#A8DEDE' : '#EEF6F6'} transform={`rotate(${rot},${ex},${ey})`} />
        </g>
      ))}
      <circle cx="60" cy="32" r="12" fill="#E07B54" opacity="0.9" />
      <circle cx="60" cy="32" r="6" fill="#F4A261" />
      <circle cx="42" cy="26" r="7" fill="#3DBDB8" opacity="0.75" />
      <circle cx="78" cy="26" r="7" fill="#3DBDB8" opacity="0.75" />
      <circle cx="36" cy="42" r="5" fill="#A8DEDE" />
      <circle cx="84" cy="42" r="5" fill="#A8DEDE" />
    </g>,
  ];

  return (
    <div style={{ textAlign: 'center' }}>
      <svg viewBox="0 0 120 140" width="120" height="140" xmlns="http://www.w3.org/2000/svg">
        {/* Soil */}
        <ellipse cx="60" cy="125" rx="35" ry="8" fill="#A8DEDE" opacity="0.3" />
        <rect x="40" y="118" width="40" height="10" rx="5" fill="#2A9D8F" opacity="0.2" />
        {plantSvgs[Math.min(stage, 4)]}
      </svg>
      <p style={{ fontSize: 11, color: '#5C8080', margin: '4px 0 0' }}>
        {['Just beginning', 'Taking root', 'Growing', 'Blooming', 'In full bloom'][Math.min(stage, 4)]}
      </p>
    </div>
  );
}
