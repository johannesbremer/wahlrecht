import { Link, Outlet, createRootRoute, createRoute, createRouter, notFound, redirect } from '@tanstack/react-router';
import { Dashboard } from './components/Dashboard';
import { REGION } from './lib/const';
import { parseSearch, stringifySearch, validateSearch } from './search';

// Suchparameter gelten für alle Parlamente, deshalb an der Wurzel
const rootRoute = createRootRoute({
  validateSearch,
  component: Outlet,
  notFoundComponent: () => (
    <div className="page"><div className="card" style={{ marginTop: 40 }}>
      <h2>Seite nicht gefunden</h2>
      <p className="sub">Dieses Parlament gibt es hier nicht. <Link to="/">Zum Bundestag</Link></p>
    </div></div>
  ),
});

/** /  → Bundestag */
const bundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: function Bund() {
    return <Dashboard region="bund" search={bundRoute.useSearch()} />;
  },
});

/** /bayern, /nrw, … → Landtag */
const landRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '$region',
  beforeLoad: ({ params, search }) => {
    if (params.region === 'bund') throw redirect({ to: '/', search });
    if (!REGION[params.region]) throw notFound();
  },
  component: function Land() {
    const { region } = landRoute.useParams();
    return <Dashboard region={region} search={landRoute.useSearch()} />;
  },
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([bundRoute, landRoute]),
  basepath: import.meta.env.BASE_URL,
  parseSearch,
  stringifySearch,
});

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
