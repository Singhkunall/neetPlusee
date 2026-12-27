'use client';

import React, { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import InteractiveSvgOcclusion, { RemoteSvgOcclusion } from '@/components/study/InteractiveSvgOcclusion';

function RenderFigureGraphic({ figNumber }: { figNumber: string }) {
  switch (figNumber) {
    case 'Figure 1.1':
      return (
        <svg viewBox="0 0 360 230" className="w-full max-w-sm mx-auto">
          {['Kingdom', 'Phylum / Division', 'Class', 'Order', 'Family', 'Genus', 'Species'].map((r, i) => {
            const y = 8 + i * 31;
            return (
              <g key={r}>
                <rect x="105" y={y} width="150" height="22" rx="5" fill="#10B981" fillOpacity="0.16" stroke="#10B981" strokeWidth="1.4" />
                <text x="180" y={y + 15} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="currentColor">{r}</text>
                {i < 6 && <line x1="180" y1={y + 22} x2="180" y2={y + 31} stroke="#10B981" strokeWidth="1.4" />}
              </g>
            );
          })}
          <line x1="60" y1="215" x2="60" y2="18" stroke="#3B82F6" strokeWidth="1.8" />
          <polygon points="60,12 56,20 64,20" fill="#3B82F6" />
          <text x="48" y="118" fontSize="9.5" fontWeight="600" fill="#3B82F6" transform="rotate(-90 48 118)" textAnchor="middle">Ascending Order</text>
        </svg>
      );

    case 'Figure 2.1':
      return (
        <svg viewBox="0 0 380 120" className="w-full max-w-sm mx-auto">
          {/* Cocci */}
          <circle cx="32" cy="45" r="7" fill="#F59E0B" fillOpacity="0.5" stroke="#D97706" strokeWidth="1.4" />
          <circle cx="48" cy="42" r="7" fill="#F59E0B" fillOpacity="0.5" stroke="#D97706" strokeWidth="1.4" />
          <circle cx="40" cy="58" r="7" fill="#F59E0B" fillOpacity="0.5" stroke="#D97706" strokeWidth="1.4" />
          <text x="40" y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">Cocci</text>
          {/* Bacilli + Spore */}
          <rect x="92" y="38" width="46" height="14" rx="7" fill="#10B981" fillOpacity="0.3" stroke="#059669" strokeWidth="1.4" />
          <circle cx="127" cy="45" r="4.5" fill="#F59E0B" stroke="#B45309" strokeWidth="1" />
          <text x="128" y="25" textAnchor="middle" fontSize="8.5" fill="#B45309" fontWeight="600">Spore</text>
          <text x="115" y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">Bacilli</text>
          {/* Spirilla + Flagellum */}
          <path d="M 185 45 Q 198 30 210 45 T 235 45 T 255 45" fill="none" stroke="#6366F1" strokeWidth="4" strokeLinecap="round" />
          <path d="M 255 45 Q 268 35 276 48" fill="none" stroke="#6366F1" strokeWidth="1.3" />
          <path d="M 255 45 Q 268 55 276 42" fill="none" stroke="#6366F1" strokeWidth="1.3" />
          <text x="268" y="27" textAnchor="middle" fontSize="8.5" fill="#6366F1" fontWeight="600">Flagellum</text>
          <text x="220" y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">Spirilla</text>
          {/* Vibrio */}
          <path d="M 320 35 Q 340 42 332 62 Q 322 50 320 35 Z" fill="#3B82F6" fillOpacity="0.35" stroke="#2563EB" strokeWidth="1.4" />
          <text x="328" y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">Vibrio</text>
        </svg>
      );

    case 'Figure 2.2':
      return (
        <svg viewBox="0 0 320 120" className="w-full max-w-sm mx-auto">
          <path d="M 40 60 Q 95 22 155 60 T 275 60" fill="none" stroke="#10B981" strokeOpacity="0.22" strokeWidth="26" strokeLinecap="round" />
          {[45, 65, 85, 108, 130, 152, 175, 198, 222, 245, 268].map((x, idx) => {
            const y = 60 + Math.sin(idx * 0.9) * 16;
            const isHeterocyst = idx === 4;
            return (
              <circle
                key={idx}
                cx={x}
                cy={y}
                r={isHeterocyst ? 10 : 7}
                fill={isHeterocyst ? '#F59E0B' : '#10B981'}
                fillOpacity={isHeterocyst ? 0.55 : 0.65}
                stroke={isHeterocyst ? '#B45309' : '#047857'}
                strokeWidth="1.5"
              />
            );
          })}
          <text x="130" y="20" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#B45309">Heterocyst (N₂ fixation)</text>
          <text x="235" y="106" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#047857">Mucilaginous sheath</text>
        </svg>
      );

    case 'Figure 2.3':
      return (
        <svg viewBox="0 0 320 110" className="w-full max-w-sm mx-auto">
          <path d="M 55 35 C 95 25, 130 25, 160 44 C 190 25, 225 25, 265 35 C 282 42, 282 68, 265 75 C 225 85, 190 85, 160 66 C 130 85, 95 85, 55 75 C 38 68, 38 42, 55 35 Z" fill="#10B981" fillOpacity="0.18" stroke="#059669" strokeWidth="2.5" />
          <path d="M 60 40 C 95 32, 128 32, 155 48 C 185 32, 222 32, 260 40 C 272 46, 272 64, 260 70 C 222 78, 185 78, 155 62 C 128 78, 95 78, 60 70 C 48 64, 48 46, 60 40 Z" fill="none" stroke="#F59E0B" strokeWidth="1.2" strokeDasharray="3 2" />
          <circle cx="105" cy="55" r="10" fill="none" stroke="#6366F1" strokeWidth="1.8" />
          <circle cx="215" cy="55" r="10" fill="none" stroke="#6366F1" strokeWidth="1.8" />
          <text x="65" y="20" fontSize="9" fontWeight="600" fill="#059669">Cell wall</text>
          <text x="160" y="20" textAnchor="middle" fontSize="9" fontWeight="600" fill="#D97706">Cell membrane</text>
          <text x="215" y="96" textAnchor="middle" fontSize="9" fontWeight="600" fill="#6366F1">DNA</text>
        </svg>
      );

    case 'Figure 2.4':
      return (
        <svg viewBox="0 0 380 120" className="w-full max-w-sm mx-auto">
          {/* (a) Dinoflagellate */}
          <polygon points="45,20 68,42 58,76 32,76 22,42" fill="#F59E0B" fillOpacity="0.25" stroke="#D97706" strokeWidth="1.5" />
          <line x1="23" y1="48" x2="67" y2="48" stroke="#D97706" strokeWidth="1.5" />
          <text x="45" y="102" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(a) Dinoflagellate</text>
          {/* (b) Euglena */}
          <ellipse cx="140" cy="50" rx="26" ry="12" fill="#10B981" fillOpacity="0.3" stroke="#059669" strokeWidth="1.5" />
          <path d="M 166 50 Q 182 38 190 46" fill="none" stroke="#059669" strokeWidth="1.5" />
          <text x="145" y="102" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(b) Euglena</text>
          {/* (c) Slime mould */}
          <path d="M 215 45 Q 230 22 250 38 Q 268 30 262 55 Q 272 72 246 70 Q 225 78 215 45 Z" fill="#F59E0B" fillOpacity="0.35" stroke="#B45309" strokeWidth="1.4" />
          <text x="242" y="102" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(c) Slime mould</text>
          {/* (d) Paramoecium */}
          <ellipse cx="332" cy="50" rx="26" ry="13" fill="#3B82F6" fillOpacity="0.2" stroke="#2563EB" strokeWidth="1.5" strokeDasharray="2 2" />
          <path d="M 326 38 Q 332 50 326 60" fill="none" stroke="#2563EB" strokeWidth="1.4" />
          <text x="332" y="102" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(d) Paramoecium</text>
        </svg>
      );

    case 'Figure 2.5':
      return (
        <svg viewBox="0 0 360 120" className="w-full max-w-sm mx-auto">
          {/* (a) Mucor */}
          <line x1="60" y1="82" x2="60" y2="38" stroke="#64748B" strokeWidth="2" />
          <circle cx="60" cy="34" r="12" fill="#64748B" fillOpacity="0.35" stroke="#475569" strokeWidth="1.5" />
          <text x="60" y="104" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">(a) Mucor</text>
          {/* (b) Aspergillus */}
          <line x1="180" y1="82" x2="180" y2="42" stroke="#10B981" strokeWidth="2" />
          <circle cx="180" cy="38" r="7" fill="#10B981" fillOpacity="0.4" stroke="#059669" strokeWidth="1.4" />
          {[-22, -11, 0, 11, 22].map((dx) => (
            <circle key={dx} cx={180 + dx} cy={22 + Math.abs(dx) * 0.3} r="2.5" fill="#059669" />
          ))}
          <text x="180" y="104" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">(b) Aspergillus</text>
          {/* (c) Agaricus */}
          <rect x="293" y="48" width="14" height="34" rx="4" fill="#F59E0B" fillOpacity="0.25" stroke="#B45309" strokeWidth="1.4" />
          <path d="M 272 48 Q 300 18 328 48 Z" fill="#EF4444" fillOpacity="0.35" stroke="#B91C1C" strokeWidth="1.5" />
          <text x="300" y="104" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">(c) Agaricus</text>
        </svg>
      );

    case 'Figure 2.6':
      return (
        <svg viewBox="0 0 380 140" className="w-full max-w-sm mx-auto">
          {/* (a) TMV */}
          <rect x="45" y="25" width="44" height="78" rx="6" fill="#10B981" fillOpacity="0.2" stroke="#059669" strokeWidth="1.6" />
          <path d="M 67 28 Q 55 38 67 48 T 67 68 T 67 88 T 67 100" fill="none" stroke="#EF4444" strokeWidth="2.2" />
          <text x="22" y="55" fontSize="9" fontWeight="700" fill="#EF4444">RNA</text>
          <text x="108" y="55" fontSize="9" fontWeight="700" fill="#059669">Capsid</text>
          <text x="67" y="125" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">(a) TMV</text>
          {/* (b) Bacteriophage */}
          <polygon points="270,15 292,28 292,52 270,65 248,52 248,28" fill="#3B82F6" fillOpacity="0.25" stroke="#2563EB" strokeWidth="1.6" />
          <rect x="263" y="65" width="14" height="6" fill="#6366F1" />
          <rect x="265" y="71" width="10" height="24" fill="#6366F1" fillOpacity="0.35" stroke="#4F46E5" strokeWidth="1.2" />
          <line x1="265" y1="95" x2="240" y2="115" stroke="#4F46E5" strokeWidth="1.5" />
          <line x1="268" y1="95" x2="252" y2="118" stroke="#4F46E5" strokeWidth="1.5" />
          <line x1="275" y1="95" x2="300" y2="115" stroke="#4F46E5" strokeWidth="1.5" />
          <line x1="272" y1="95" x2="288" y2="118" stroke="#4F46E5" strokeWidth="1.5" />
          <text x="312" y="38" fontSize="8.5" fontWeight="600" fill="currentColor">Head</text>
          <text x="312" y="68" fontSize="8.5" fontWeight="600" fill="currentColor">Collar</text>
          <text x="312" y="85" fontSize="8.5" fontWeight="600" fill="currentColor">Sheath</text>
          <text x="312" y="114" fontSize="8.5" fontWeight="600" fill="currentColor">Tail fibres</text>
          <text x="270" y="132" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">(b) Bacteriophage</text>
        </svg>
      );

    case 'Figure 3.1':
      return (
        <svg viewBox="0 0 380 125" className="w-full max-w-sm mx-auto">
          {/* Volvox */}
          <circle cx="48" cy="48" r="24" fill="#10B981" fillOpacity="0.15" stroke="#10B981" strokeWidth="1.5" />
          <circle cx="42" cy="44" r="6" fill="#10B981" fillOpacity="0.5" />
          <circle cx="56" cy="54" r="5" fill="#10B981" fillOpacity="0.5" />
          <text x="48" y="96" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(a) Volvox</text>
          {/* Fucus (Brown) */}
          <path d="M 160 85 L 160 65 Q 140 45 148 25 Q 160 40 160 55 Q 168 35 180 22 Q 182 48 160 65" fill="#B45309" fillOpacity="0.25" stroke="#92400E" strokeWidth="1.5" />
          <circle cx="152" cy="34" r="3.5" fill="#F59E0B" stroke="#92400E" strokeWidth="1" />
          <circle cx="172" cy="32" r="3.5" fill="#F59E0B" stroke="#92400E" strokeWidth="1" />
          <text x="195" y="34" fontSize="8" fontWeight="600" fill="#B45309">Air bladder</text>
          <text x="160" y="98" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(b) Fucus (Frond/Stipe/Holdfast)</text>
          {/* Porphyra / Polysiphonia (Red) */}
          <path d="M 295 82 Q 280 55 292 25 Q 315 30 318 55 Q 310 75 295 82 Z" fill="#EF4444" fillOpacity="0.25" stroke="#DC2626" strokeWidth="1.5" />
          <text x="302" y="98" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(c) Porphyra (Frond)</text>
        </svg>
      );

    case 'Figure 3.2':
      return (
        <svg viewBox="0 0 380 130" className="w-full max-w-sm mx-auto">
          {/* Marchantia */}
          <path d="M 25 85 Q 50 72 80 85 Q 60 100 25 85 Z" fill="#10B981" fillOpacity="0.3" stroke="#059669" strokeWidth="1.5" />
          <line x1="52" y1="78" x2="52" y2="36" stroke="#059669" strokeWidth="1.8" />
          <circle cx="52" cy="34" r="9" fill="#10B981" fillOpacity="0.4" stroke="#059669" strokeWidth="1.4" />
          <circle cx="52" cy="84" r="4" fill="#047857" />
          <text x="52" y="18" textAnchor="middle" fontSize="8" fontWeight="600" fill="#059669">Archegoniophore</text>
          <text x="52" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(a) Marchantia</text>
          {/* Funaria */}
          <line x1="185" y1="92" x2="185" y2="55" stroke="#059669" strokeWidth="2.5" />
          <path d="M 185 55 Q 190 30 205 26" fill="none" stroke="#D97706" strokeWidth="1.8" />
          <ellipse cx="209" cy="28" rx="6" ry="4" fill="#F59E0B" stroke="#B45309" strokeWidth="1.2" />
          <text x="232" y="28" fontSize="8" fontWeight="600" fill="#B45309">Capsule</text>
          <text x="218" y="46" fontSize="8" fontWeight="600" fill="#B45309">Seta</text>
          <text x="185" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(c) Funaria (Sporophyte + Gametophyte)</text>
          {/* Sphagnum */}
          <line x1="315" y1="92" x2="315" y2="26" stroke="#10B981" strokeWidth="2" />
          {[36, 48, 60, 72].map((y) => (
            <g key={y}>
              <line x1="315" y1={y} x2="296" y2={y + 6} stroke="#10B981" strokeWidth="1.5" />
              <line x1="315" y1={y} x2="334" y2={y + 6} stroke="#10B981" strokeWidth="1.5" />
            </g>
          ))}
          <text x="315" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(d) Sphagnum</text>
        </svg>
      );

    case 'Figure 3.3':
      return (
        <svg viewBox="0 0 380 130" className="w-full max-w-sm mx-auto">
          {/* Selaginella */}
          <path d="M 35 88 Q 55 55 85 32" fill="none" stroke="#10B981" strokeWidth="2" />
          <path d="M 55 68 L 75 75" fill="none" stroke="#10B981" strokeWidth="1.6" />
          <text x="60" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(a) Selaginella</text>
          {/* Equisetum */}
          <line x1="180" y1="95" x2="180" y2="30" stroke="#059669" strokeWidth="2.5" />
          <ellipse cx="180" cy="24" rx="6" ry="10" fill="#F59E0B" fillOpacity="0.4" stroke="#B45309" strokeWidth="1.4" />
          {[46, 62, 78].map((y) => (
            <g key={y}>
              <line x1="162" y1={y - 6} x2="180" y2={y} stroke="#10B981" strokeWidth="1.4" />
              <line x1="198" y1={y - 6} x2="180" y2={y} stroke="#10B981" strokeWidth="1.4" />
            </g>
          ))}
          <text x="208" y="26" fontSize="8" fontWeight="600" fill="#B45309">Strobilus</text>
          <text x="210" y="64" fontSize="8" fontWeight="600" fill="#059669">Node / Internode</text>
          <text x="180" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(b) Equisetum</text>
          {/* Salvinia */}
          <ellipse cx="298" cy="52" rx="12" ry="7" fill="#10B981" fillOpacity="0.4" stroke="#059669" strokeWidth="1.4" />
          <ellipse cx="322" cy="52" rx="12" ry="7" fill="#10B981" fillOpacity="0.4" stroke="#059669" strokeWidth="1.4" />
          <line x1="310" y1="58" x2="302" y2="92" stroke="#64748B" strokeWidth="1.2" />
          <line x1="310" y1="58" x2="318" y2="92" stroke="#64748B" strokeWidth="1.2" />
          <text x="310" y="114" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(d) Salvinia</text>
        </svg>
      );

    case 'Figure 3.4':
      return (
        <svg viewBox="0 0 380 125" className="w-full max-w-sm mx-auto">
          {/* Cycas */}
          <rect x="48" y="55" width="12" height="38" fill="#92400E" fillOpacity="0.4" />
          <path d="M 54 55 L 28 32 M 54 55 L 54 22 M 54 55 L 80 32" stroke="#059669" strokeWidth="2.5" />
          <text x="54" y="112" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(a) Cycas</text>
          {/* Pinus */}
          <polygon points="180,20 152,85 208,85" fill="#059669" fillOpacity="0.28" stroke="#047857" strokeWidth="1.5" />
          <rect x="176" y="85" width="8" height="10" fill="#78350F" />
          <text x="180" y="112" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(b) Pinus</text>
          {/* Ginkgo */}
          <line x1="295" y1="90" x2="325" y2="32" stroke="#78350F" strokeWidth="2.5" />
          <path d="M 305 55 Q 290 42 308 38 Q 315 48 305 55 Z" fill="#10B981" fillOpacity="0.5" stroke="#059669" strokeWidth="1.2" />
          <circle cx="318" cy="64" r="4" fill="#F59E0B" stroke="#B45309" strokeWidth="1" />
          <text x="336" y="42" fontSize="8" fontWeight="600" fill="#78350F">Long Shoot</text>
          <text x="336" y="68" fontSize="8" fontWeight="600" fill="#B45309">Seeds</text>
          <text x="310" y="112" textAnchor="middle" fontSize="9" fontWeight="700" fill="currentColor">(c) Ginkgo</text>
        </svg>
      );

    case 'Figure 3.5':
    default:
      return (
        <svg viewBox="0 0 360 115" className="w-full max-w-sm mx-auto">
          {/* Dicot */}
          <line x1="90" y1="88" x2="90" y2="38" stroke="#059669" strokeWidth="2.2" />
          <ellipse cx="74" cy="60" rx="14" ry="8" fill="#10B981" fillOpacity="0.35" stroke="#059669" strokeWidth="1.3" />
          <ellipse cx="106" cy="56" rx="14" ry="8" fill="#10B981" fillOpacity="0.35" stroke="#059669" strokeWidth="1.3" />
          <circle cx="90" cy="30" r="10" fill="#F59E0B" fillOpacity="0.45" stroke="#D97706" strokeWidth="1.4" />
          <text x="90" y="106" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">(a) Dicotyledon</text>
          {/* Monocot */}
          <path d="M 270 88 Q 252 48 248 24 M 270 88 Q 270 46 270 20 M 270 88 Q 288 48 292 24" fill="none" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" />
          <text x="270" y="106" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">(b) Monocotyledon</text>
        </svg>
      );
  }
}

export function NcertFigureGraphic({
  figNumber,
  imagePath,
  title,
}: {
  figNumber: string;
  imagePath?: string;
  title?: string;
}) {
  const [zoom, setZoom] = useState(1);

  if (!imagePath) {
    return (
      <InteractiveSvgOcclusion title={title ?? figNumber} diagramId={figNumber}>
        <RenderFigureGraphic figNumber={figNumber} />
      </InteractiveSvgOcclusion>
    );
  }

  const cleanPath = imagePath.split('?')[0].toLowerCase();
  if (cleanPath.endsWith('.svg')) {
    return <RemoteSvgOcclusion src={imagePath} alt={title ?? figNumber} />;
  }

  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-100 p-2 sm:p-3">
      <div className="flex justify-end gap-1 mb-1 no-print">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(1))));
          }}
          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
          title="Zoom out"
          aria-label="Zoom out"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoom(1);
          }}
          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
          title="Reset zoom"
          aria-label="Reset zoom"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => Math.min(2.4, Number((z + 0.2).toFixed(1))));
          }}
          className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
          title="Zoom in"
          aria-label="Zoom in"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-auto py-1" style={{ touchAction: 'pan-x pan-y pinch-zoom' }}>
        <div
          style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
          className="transition-transform"
        >
          <img
            src={imagePath}
            alt={title ?? figNumber}
            className="w-full max-h-80 object-contain mx-auto rounded-lg"
          />
        </div>
      </div>
    </div>
  );
}
