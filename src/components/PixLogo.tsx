import React from 'react';
import pixLogoSrc from '@/assets/pix-logo.png';

interface PixLogoProps {
  className?: string;
  size?: number;
}

const PixLogo: React.FC<PixLogoProps> = ({ className = '', size = 24 }) => {
  return (
    <img
      src={pixLogoSrc}
      alt="PIX"
      width={size}
      height={size}
      className={className}
      style={{ objectFit: 'contain' }}
    />
  );
};

export default PixLogo;
