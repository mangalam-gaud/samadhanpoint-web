import React, { useEffect } from 'react';

export const SplashScreen: React.FC<{ onFinish: () => void }> = ({ onFinish }) => {
  useEffect(() => {
    const splash = document.getElementById('native-splash');
    
    if (splash) {
      splash.style.transition = 'opacity 0.15s ease-out';
      splash.style.opacity = '0';
      splash.style.pointerEvents = 'none';
      
      const timer = setTimeout(() => {
        if (splash.parentNode) {
          splash.remove();
        }
        onFinish();
      }, 150);

      return () => clearTimeout(timer);
    } else {
      onFinish();
    }
  }, [onFinish]);

  return null;
};
