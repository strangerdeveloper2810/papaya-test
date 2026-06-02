import type { ReactNode } from "react";

interface ICardProps {
  children: ReactNode;
  className?: string;
}

/** Standard card container — white bg, rounded, shadow, border, padding. */
export default function Card({ children, className = "" }: ICardProps) {
  return (
    <div className={`bg-white rounded-lg shadow-sm border p-4 ${className}`}>
      {children}
    </div>
  );
}
