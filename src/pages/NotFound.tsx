import { Link } from 'react-router-dom';
import { Drumstick } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-fried-400 to-ember-500 text-coal-950">
        <Drumstick size={26} />
      </div>
      <h2 className="font-display text-xl font-semibold text-bone-50">Page not found</h2>
      <p className="mt-2 text-sm text-bone-500">
        That page is not part of the Fried Chicks closing system.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-xl bg-fried-400 px-4 py-2.5 text-sm font-medium text-coal-950 transition hover:bg-fried-300"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
