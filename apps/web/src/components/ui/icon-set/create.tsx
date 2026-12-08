/** Shared factory for the Solar Bold Duotone icons re-exported by `components/ui/icons`. */
import {
  forwardRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
  type SVGProps,
} from 'react';
import { cn } from '@/lib/cn';

export interface SolarIconData {
  body: string;
  width: number;
  height: number;
}

export interface AppIconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  size?: number | string;
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
}

export type AppIcon = ForwardRefExoticComponent<AppIconProps & RefAttributes<SVGSVGElement>>;
export type LucideProps = AppIconProps;
export type LucideIcon = AppIcon;

export function createSolarIcon(displayName: string, data: SolarIconData): AppIcon {
  const SolarIcon = forwardRef<SVGSVGElement, AppIconProps>(function SolarIcon(
    {
      className,
      size,
      width,
      height,
      strokeWidth: _strokeWidth,
      absoluteStrokeWidth: _absoluteStrokeWidth,
      ...rest
    },
    ref,
  ) {
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${data.width} ${data.height}`}
        width={width ?? size ?? '1em'}
        height={height ?? size ?? '1em'}
        fill="none"
        focusable="false"
        className={cn('inline-block shrink-0 align-middle', className)}
        dangerouslySetInnerHTML={{ __html: data.body }}
        {...rest}
      />
    );
  });
  SolarIcon.displayName = displayName;
  return SolarIcon;
}
