'use client';

import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { cloneElement, isValidElement, type ReactElement, useState } from 'react';

interface InputPasswordContainerProps {
  children: ReactElement<{ type?: string }>;
}

export function InputPasswordContainer({ children }: InputPasswordContainerProps) {
  const [isVisible, setIsVisible] = useState(false);

  const toggleVisibility = () => setIsVisible((prevState) => !prevState);

  return (
    <div className="space-y-2">
      <div className="relative">
        {isValidElement(children) &&
          cloneElement(children, {
            type: isVisible ? 'text' : 'password',
          })}
        <button
          className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-lg text-muted-foreground/80 outline-offset-2 transition-colors hover:text-foreground focus:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring/70 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
          type="button"
          onClick={toggleVisibility}
          aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={isVisible}
        >
          {isVisible ? <IconEyeOff size={16} aria-hidden="true" /> : <IconEye size={16} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
