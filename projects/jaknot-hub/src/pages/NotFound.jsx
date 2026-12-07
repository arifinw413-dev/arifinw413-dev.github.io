import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-20 text-center">
      <p className="font-currency-tabular text-[40px] font-semibold text-primary">404</p>
      <h2 className="font-headline-md text-headline-md">Page not found</h2>
      <Link to="/" className="rounded-lg bg-primary px-3.5 py-2 font-label-sm text-label-md font-semibold text-on-primary">
        Back to Dashboard
      </Link>
    </div>
  );
}
