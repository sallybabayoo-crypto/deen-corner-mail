import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import './styles.css';
import { SiteProvider } from './lib/site';
import { Layout } from './components/Layout';
import Home from './pages/Home';
import { useFeatured } from './lib/site';

const Inside = lazy(() => import('./pages/Inside'));
const Collections = lazy(() => import('./pages/Collections'));
const CollectionPage = lazy(() => import('./pages/CollectionPage'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const Story = lazy(() => import('./pages/Story'));
const Faq = lazy(() => import('./pages/Faq'));
const Policy = lazy(() => import('./pages/Policy'));
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderStatus = lazy(() => import('./pages/OrderStatus'));
const Account = lazy(() => import('./pages/Account'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Admin = lazy(() => import('./admin/Admin'));

/** /join always opens checkout for the current featured edition. */
function Join() {
  const c = useFeatured();
  return <Navigate to={`/checkout/${c?.slug ?? 'dear-sister-begin-again'}`} replace />;
}

function PageLoading() {
  return <div className="container-page py-24"><div className="skeleton mx-auto h-10 w-2/3 max-w-md" /><div className="skeleton mx-auto mt-6 h-4 w-1/2 max-w-sm" /></div>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <SiteProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/admin/*" element={<Admin />} />
              <Route element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="whats-inside" element={<Inside />} />
                <Route path="collections" element={<Collections />} />
                <Route path="collections/:slug" element={<CollectionPage />} />
                <Route path="how-it-works" element={<HowItWorks />} />
                <Route path="our-story" element={<Story />} />
                <Route path="join" element={<Join />} />
                <Route path="founding-sisters" element={<Join />} />
                <Route path="faq" element={<Faq />} />
                <Route path="policies/:slug" element={<Policy />} />
                <Route path="checkout" element={<Navigate to="/collections" replace />} />
                <Route path="checkout/:slug" element={<Checkout />} />
                <Route path="order/:reference" element={<OrderStatus />} />
                <Route path="account" element={<Account />} />
                <Route path="auth/callback" element={<AuthCallback />} />
                <Route path="thank-you" element={<Join />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </SiteProvider>
    </MotionConfig>
  </StrictMode>,
);
