import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="muted mt-2 text-sm">The page you are looking for does not exist.</p>
      <Link to="/" className="btn-primary mt-6">
        Back to Insightly
      </Link>
    </div>
  );
}
