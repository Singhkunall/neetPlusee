'use client';

import React from 'react';
import { RichMarkdown } from '@/components/RichMarkdown';

interface MathTextProps {
  text: string;
  className?: string;
  block?: boolean;
}

export function MathText({ text, className = '', block = false }: MathTextProps) {
  if (!text) return null;
  const content = block && !text.trim().startsWith('$') ? `$$${text}$$` : text;
  return <RichMarkdown content={content} className={className} inline={!block} />;
}
