import { type ButtonHTMLAttributes } from 'react';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
const variants = cva('button', {
  variants: {
    variant: { primary: 'button-primary', outline: 'button-outline', danger: 'button-danger' },
  },
  defaultVariants: { variant: 'outline' },
});
export function Button({
  className,
  variant,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'danger' }) {
  return <button className={twMerge(clsx(variants({ variant }), className))} {...props} />;
}
