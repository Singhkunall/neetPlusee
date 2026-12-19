'use client';

import React, { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import type { DiagramEntry } from '@/types/neet';

function DiagramSvg({ svgType }: { svgType: DiagramEntry['svgType'] }) {
  if (svgType === 'projectile-motion') {
    return (
      <svg viewBox="0 0 420 200" className="w-full max-w-md mx-auto">
        <line x1="30" y1="170" x2="390" y2="170" stroke="currentColor" strokeWidth="1.5" className="text-slate-400" />
        <line x1="30" y1="170" x2="30" y2="20" stroke="currentColor" strokeWidth="1.5" className="text-slate-400" />
        <path d="M 30 170 Q 200 10 370 170" fill="none" stroke="#3B82F6" strokeWidth="2.5" />
        <line x1="30" y1="170" x2="95" y2="105" stroke="#10B981" strokeWidth="2" />
        <line x1="200" y1="90" x2="200" y2="170" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="4 4" />
        <line x1="200" y1="90" x2="260" y2="90" stroke="#10B981" strokeWidth="2" />
        <circle cx="200" cy="90" r="4" fill="#3B82F6" />
        <text x="65" y="158" fontSize="11" fill="currentColor">θ</text>
        <text x="98" y="102" fontSize="11" fill="#10B981" fontWeight="600">u</text>
        <text x="206" y="135" fontSize="11" fill="#F59E0B" fontWeight="600">H_max</text>
        <text x="235" y="82" fontSize="11" fill="#10B981" fontWeight="600">v = u cosθ</text>
        <text x="190" y="188" fontSize="11" fill="currentColor">Range (R)</text>
      </svg>
    );
  }

  if (svgType === 'electric-field-dipole') {
    return (
      <svg viewBox="0 0 420 180" className="w-full max-w-md mx-auto">
        <line x1="40" y1="90" x2="380" y2="90" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" className="text-slate-400" />
        <line x1="210" y1="20" x2="210" y2="160" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" className="text-slate-400" />
        <circle cx="150" cy="90" r="14" fill="#EF4444" fillOpacity="0.18" stroke="#EF4444" strokeWidth="2" />
        <text x="143" y="94" fontSize="12" fontWeight="700" fill="#EF4444">-q</text>
        <circle cx="270" cy="90" r="14" fill="#3B82F6" fillOpacity="0.18" stroke="#3B82F6" strokeWidth="2" />
        <text x="261" y="94" fontSize="12" fontWeight="700" fill="#3B82F6">+q</text>
        <line x1="170" y1="70" x2="250" y2="70" stroke="#6366F1" strokeWidth="2" />
        <text x="198" y="63" fontSize="11" fontWeight="600" fill="#6366F1">p →</text>
        <text x="300" y="82" fontSize="11" fill="currentColor">E_axial = 2kp/r³</text>
        <text x="218" y="34" fontSize="11" fill="currentColor">E_eq = kp/r³ (←)</text>
      </svg>
    );
  }

  if (svgType === 'cell-cycle') {
    return (
      <svg viewBox="0 0 260 220" className="w-full max-w-xs mx-auto">
        <circle cx="130" cy="110" r="76" fill="none" stroke="currentColor" strokeWidth="18" className="text-slate-100 dark:text-slate-800" />
        <path d="M 130 34 A 76 76 0 0 1 206 110" fill="none" stroke="#10B981" strokeWidth="18" />
        <path d="M 206 110 A 76 76 0 0 1 130 186" fill="none" stroke="#3B82F6" strokeWidth="18" />
        <path d="M 130 186 A 76 76 0 0 1 65 148" fill="none" stroke="#6366F1" strokeWidth="18" />
        <path d="M 65 148 A 76 76 0 0 1 130 34" fill="none" stroke="#F59E0B" strokeWidth="18" />
        <text x="172" y="62" fontSize="11" fontWeight="700" fill="#10B981">G₁</text>
        <text x="174" y="166" fontSize="11" fontWeight="700" fill="#3B82F6">S (2C→4C)</text>
        <text x="72" y="176" fontSize="11" fontWeight="700" fill="#6366F1">G₂</text>
        <text x="58" y="72" fontSize="11" fontWeight="700" fill="#F59E0B">M-Phase</text>
        <text x="97" y="114" fontSize="12" fontWeight="700" fill="currentColor">Cell Cycle</text>
      </svg>
    );
  }

  if (svgType === 'cardiac-cycle') {
    return (
      <svg viewBox="0 0 420 140" className="w-full max-w-md mx-auto">
        <rect x="20" y="45" width="60" height="36" rx="6" fill="#10B981" fillOpacity="0.2" stroke="#10B981" strokeWidth="1.5" />
        <text x="27" y="67" fontSize="10" fontWeight="700" fill="#10B981">AS (0.1s)</text>
        <rect x="86" y="45" width="140" height="36" rx="6" fill="#3B82F6" fillOpacity="0.2" stroke="#3B82F6" strokeWidth="1.5" />
        <text x="108" y="67" fontSize="10" fontWeight="700" fill="#3B82F6">Ventricular Systole (0.3s)</text>
        <rect x="232" y="45" width="168" height="36" rx="6" fill="#6366F1" fillOpacity="0.2" stroke="#6366F1" strokeWidth="1.5" />
        <text x="264" y="67" fontSize="10" fontWeight="700" fill="#6366F1">Joint Diastole (0.4s)</text>
        <text x="72" y="102" fontSize="10" fill="#EF4444" fontWeight="600">↑ Lub (AV close)</text>
        <text x="215" y="102" fontSize="10" fill="#F59E0B" fontWeight="600">↑ Dub (Semilunar close)</text>
      </svg>
    );
  }

  if (svgType === 'taxonomic-hierarchy') {
    const ranks = [
      { label: 'Kingdom', color: '#6366F1' },
      { label: 'Phylum / Division', color: '#8B5CF6' },
      { label: 'Class', color: '#3B82F6' },
      { label: 'Order', color: '#0EA5E9' },
      { label: 'Family', color: '#14B8A6' },
      { label: 'Genus', color: '#10B981' },
      { label: 'Species (Lowest)', color: '#059669' },
    ];
    return (
      <svg viewBox="0 0 420 270" className="w-full max-w-md mx-auto">
        {ranks.map((r, i) => {
          const y = 12 + i * 36;
          return (
            <g key={r.label}>
              <rect
                x="110"
                y={y}
                width="170"
                height="26"
                rx="6"
                fill={r.color}
                fillOpacity="0.16"
                stroke={r.color}
                strokeWidth="1.5"
              />
              <text x="195" y={y + 17} textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor">
                {r.label}
              </text>
              {i < ranks.length - 1 && (
                <line x1="195" y1={y + 26} x2="195" y2={y + 36} stroke={r.color} strokeWidth="1.5" />
              )}
            </g>
          );
        })}
        <line x1="65" y1="245" x2="65" y2="25" stroke="#10B981" strokeWidth="2" />
        <polygon points="65,18 60,28 70,28" fill="#10B981" />
        <text x="55" y="135" fontSize="10" fontWeight="600" fill="#10B981" transform="rotate(-90 55 135)" textAnchor="middle">
          Ascending Order (NCERT Fig 1.1)
        </text>
        <line x1="325" y1="25" x2="325" y2="245" stroke="#F59E0B" strokeWidth="2" />
        <polygon points="325,252 320,242 330,242" fill="#F59E0B" />
        <text x="342" y="135" fontSize="10" fontWeight="600" fill="#F59E0B" transform="rotate(90 342 135)" textAnchor="middle">
          Common Characters Increase ↓
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 420 140" className="w-full max-w-md mx-auto">
      <rect x="16" y="48" width="110" height="40" rx="8" fill="#6366F1" fillOpacity="0.15" stroke="#6366F1" strokeWidth="1.5" />
      <text x="28" y="72" fontSize="11" fontWeight="700" fill="currentColor">CH₃-CH=CH₂</text>
      <line x1="134" y1="60" x2="210" y2="38" stroke="#10B981" strokeWidth="2" />
      <text x="148" y="40" fontSize="10" fill="#10B981" fontWeight="600">HBr (Markov.)</text>
      <rect x="218" y="16" width="180" height="36" rx="8" fill="#10B981" fillOpacity="0.15" stroke="#10B981" strokeWidth="1.5" />
      <text x="232" y="38" fontSize="11" fontWeight="600" fill="currentColor">CH₃-CH(Br)-CH₃ (2°)</text>
      <line x1="134" y1="76" x2="210" y2="98" stroke="#F59E0B" strokeWidth="2" />
      <text x="142" y="105" fontSize="10" fill="#F59E0B" fontWeight="600">HBr + ROOR</text>
      <rect x="218" y="82" width="180" height="36" rx="8" fill="#F59E0B" fillOpacity="0.15" stroke="#F59E0B" strokeWidth="1.5" />
      <text x="232" y="104" fontSize="11" fontWeight="600" fill="currentColor">CH₃-CH₂-CH₂Br (1°)</text>
    </svg>
  );
}

export function DiagramViewer({ diagram }: { diagram: DiagramEntry }) {
  const [zoom, setZoom] = useState(1);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{diagram.title}</p>
        <div className="flex items-center gap-1 no-print">
          <button
            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(1))))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setZoom(1)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            title="Reset zoom"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(1))))}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-auto py-2">
        <div style={{ transform: `scale(${zoom})`, transformOrigin: 'center' }} className="transition-transform">
          <DiagramSvg svgType={diagram.svgType} />
        </div>
      </div>

      <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 text-center">{diagram.caption}</p>
    </div>
  );
}
