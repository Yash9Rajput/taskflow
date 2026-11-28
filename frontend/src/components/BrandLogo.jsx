import React from 'react';

// The TaskFlow ribbon logo (public/logo.png). `size` is the height; the width follows the artwork. `float` adds the same gentle up-and-down motion
// used on the login page. Keyframes are included here, so it works on any page.
export default function BrandLogo({ size = 30, float = false, glow = false, style }) {
  return (
    <>
      {float && <style>{`@keyframes tfLogoFloat{0%,100%{transform:translateY(0) rotate(0deg)}33%{transform:translateY(-12px) rotate(1deg)}66%{transform:translateY(-6px) rotate(-1deg)}}`}</style>}
      <img
        src={`${process.env.PUBLIC_URL || ''}/logo.png`}
        alt="TaskFlow"
        height={size}
        draggable={false}
        style={{
          height: size, width: 'auto', display: 'block', flexShrink: 0,
          animation: float ? 'tfLogoFloat 5s ease-in-out infinite' : undefined,
          filter: glow ? 'drop-shadow(0 8px 24px rgba(99,102,241,0.55))' : undefined,
          ...style,
        }}
      />
    </>
  );
}
