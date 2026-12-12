import { cn } from '@/lib/cn';

type ContainerProps<T extends React.ElementType> = {
  as?: T;
  className?: string;
  children?: React.ReactNode;
} & Omit<React.ComponentPropsWithoutRef<T>, 'as' | 'className' | 'children'>;

/** The one page width (DESIGN.md spacing.container): 1440 px, 16 / 24 / 32 / 40 px side padding. */
export function Container<T extends React.ElementType = 'div'>({
  as,
  className,
  children,
  ...rest
}: ContainerProps<T>) {
  const Tag = (as ?? 'div') as React.ElementType;
  return (
    <Tag
      className={cn('mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 xl:px-10', className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
