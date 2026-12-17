import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <p className="font-mono-code text-xs uppercase tracking-widest text-[var(--accent-primary)]">
        404 · Not Found
      </p>
      <h1 className="mt-2 font-serif-display text-5xl text-[var(--text-primary)]">
        Page Not Found
      </h1>
      <p className="mt-3 text-sm text-[var(--text-secondary)]">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link to="/" className="mt-6 inline-block">
        <Button>Return Home</Button>
      </Link>
    </div>
  );
}
