interface IPageTitleProps {
  children: string;
}

/** Consistent page heading — used across loading state and main view. */
export default function PageTitle({ children }: IPageTitleProps) {
  return <h1 className="text-2xl font-bold mb-6">{children}</h1>;
}
