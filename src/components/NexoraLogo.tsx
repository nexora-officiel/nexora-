import React from 'react';

export function NexoraAvatarCrest({ size = 84 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-full bg-black border-2 border-neutral-800 flex items-center justify-center overflow-hidden shrink-0 shadow-sm"
      aria-label="Avatar NEXORA"
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full"
        role="img"
        aria-label="Emblème NEXORA"
      >
        <rect width="100" height="100" fill="#0A0A0D" />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="#FE2C55"
          strokeWidth="3"
        />
        <circle
          cx="50"
          cy="50"
          r="35"
          fill="none"
          stroke="#25F4EE"
          strokeWidth="1.5"
          strokeDasharray="6 4"
        />
        <path
          d="M32 68V32h9l18 23V32h9v36h-9L41 45v23h-9z"
          fill="#FFFFFF"
        />
      </svg>
    </div>
  );
}

export function NexoraWordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`font-display font-extrabold tracking-tight text-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
        dark ? 'text-white' : 'text-black'
      }`}
    >
      <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#FE2C55]" />
      <span>NEXORA</span>
    </span>
  );
}
