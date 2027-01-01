import type { ComponentProps } from 'react';

interface Props extends Omit<ComponentProps<'button'>, 'type'> {
  /** primary = sidans viktigaste val, danger = tar bort något. Utelämnad = vanlig grå knapp. */
  variant?: 'primary' | 'success' | 'danger';
  size?: 'small' | 'big';
  /** Full bredd. */
  block?: boolean;
  /** Utan bakgrund, för val som inte ska synas lika mycket. */
  ghost?: boolean;
}

/** Appens knapp. Använd den i stället för `className="btn …"`, så att stilen alltid kommer med. */
export function Button({ variant, size, block, ghost, className, ...rest }: Props) {
  const classes = ['btn', variant, size, block && 'block', ghost && 'ghost', className].filter(Boolean).join(' ');
  return <button type="button" className={classes} {...rest} />;
}
