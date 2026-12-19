import React from 'react';

interface CardIconProps {
  src: string;
  color: string;
  size?: number;
  className?: string;
}

/**
 * Recolors any transparent white Game-Icon SVG cleanly via CSS mask-image.
 */
export function CardIcon({ src, color, size = 28, className = '' }: CardIconProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
      }}
    />
  );
}
