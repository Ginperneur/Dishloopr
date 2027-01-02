import { Suspense } from 'react';
import { lazyWithRetry as lazy } from '@/lib/lazyWithRetry';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import '@/i18n';
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { ErrorBoundary } from "@/components/errors/ErrorBoundary";
import { Skeleton } from "@/components/ui/skeleton";
import { AfterIdle } from "@/components/util/AfterIdle";
const OnboardingDialog = lazy(() => import("@/components/onboarding/OnboardingDialog").then((m) => ({ default: m.OnboardingDialog })));
import { CookieConsent } from "@/components/legal/CookieConsent";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { RestaurantMetricsObserver } from '@/components/analytics/RestaurantMetricsObserver';
import { NativeBridge, NativeSplashGate } from '@/components/native/NativeBridge';
import { sellsWebPackages } from '@/lib/native';

// Eagerly load the landing route only; search loads on first use.
import Index from "./pages/Index";

// Lazy load all other routes
const FoodMatchPage = lazy(() => import("./pages/FoodMatchPage"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const RestaurantPage = lazy(() => import("./pages/RestaurantPage"));
const RestaurantOptoutPage = lazy(() => import("./pages/RestaurantOptoutPage"));
const PackagesPage = lazy(() => import("./pages/PackagesPage"));
const ThanksPage = lazy(() => import("./pages/ThanksPage"));
const AppReturnPage = lazy(() => import("./pages/AppReturnPage"));
const RestaurantInvitePage = lazy(() => import("./pages/RestaurantInvitePage"));
const UnsubscribePage = lazy(() => import("./pages/UnsubscribePage"));
const NewsletterUnsubscribePage = lazy(() => import("./pages/NewsletterUnsubscribePage"));
const PlacesExplainedPage = lazy(() => import("./pages/PlacesExplainedPage"));
const PaidPlacesPage = lazy(() => import("./pages/PaidPlacesPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const EmailConfirmPage = lazy(() => import("./pages/EmailConfirmPage"));
const ClaimRestaurantPage = lazy(() => import("./pages/ClaimRestaurantPage"));
const OwnerDashboard = lazy(() => import("./pages/OwnerDashboard"));
const InternalFeedbackPage = lazy(() => import("./pages/InternalFeedbackPage"));
const FoodieDashboard = lazy(() => import("./pages/FoodieDashboard"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const TermsPage = lazy(() => import("./pages/TermsPage"));
const ReviewPolicyPage = lazy(() => import("./pages/ReviewPolicyPage"));
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const ClaimPage = lazy(() => import("./pages/ClaimPage"));
const FavoritesPage = lazy(() => import("./pages/FavoritesPage"));
const ListsPage = lazy(() => import("./pages/ListsPage"));
const ListDetailPage = lazy(() => import("./pages/ListDetailPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const DeleteAccountPage = lazy(() => import("./pages/DeleteAccountPage"));
const InsightsPage = lazy(() => import("./pages/InsightsPage"));
const CollectionsPage = lazy(() => import("./pages/CollectionsPage"));
const CollectionPage = lazy(() => import("./pages/CollectionPage"));
const DishCityPage = lazy(() => import("./pages/DishCityPage"));
const DishCityIndexPage = lazy(() => import("./pages/DishCityIndexPage"));
const DishPillarPage = lazy(() => import("./pages/DishPillarPage"));
const CityIndexPage = lazy(() => import("./pages/CityIndexPage"));
const CityDetailPage = lazy(() => import("./pages/CityDetailPage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const VoorRestaurantsPage = lazy(() => import("./pages/VoorRestaurantsPage"));
const AddRestaurantPage = lazy(() => import("./pages/AddRestaurantPage"));
const SuggestRestaurantPage = lazy(() => import("./pages/SuggestRestaurantPage"));
const EventsPage = lazy(() => import("./pages/EventsPage"));
const MenuServicePage = lazy(() => import("./pages/MenuServicePage"));
const EventDetailPage = lazy(() => import("./pages/EventDetailPage"));
const VotePage = lazy(() => import("./pages/VotePage"));

// Legacy /stad/:citySlug → canonical /steden/:citySlug redirect (preserves slug)
const RedirectStadToSteden = () => {
  const { citySlug } = useParams();
  return <Navigate to={`/steden/${citySlug ?? ''}`} replace />;
};

// Page loading fallback
function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="space-y-4 w-full max-w-md px-4">
        <Skeleton className="h-8 w-48 mx-auto" />
        <Skeleton className="h-4 w-64 mx-auto" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const App = () => (
  <ErrorBoundary>
    <ThemeProvider defaultTheme="system" storageKey="dishloopr-theme">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            <ConfirmProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
                <RestaurantMetricsObserver />
                <NativeBridge />
                <Suspense fallback={<PageLoader />}>
                  <CookieConsent />
                  <AfterIdle><OnboardingDialog /></AfterIdle>
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/restaurant/:slug" element={<RestaurantPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<Navigate to="/login?tab=signup" replace />} />
                  <Route path="/signup" element={<Navigate to="/login?tab=signup" replace />} />
                  <Route path="/sign-up" element={<Navigate to="/login?tab=signup" replace />} />
                  <Route path="/sign-in" element={<Navigate to="/login?tab=login" replace />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/email-confirm" element={<EmailConfirmPage />} />
                  <Route path="/owner" element={<OwnerDashboard />} />
                  <Route path="/dashboard" element={<OwnerDashboard />} />
                  <Route path="/owner-dashboard" element={<OwnerDashboard />} />
                  <Route path="/eigenaar" element={<OwnerDashboard />} />
                  <Route path="/eigenaar/:key" element={<OwnerDashboard />} />
                  <Route path="/my-dashboard" element={<FoodieDashboard />} />
                  <Route path="/feedback/:restaurantId" element={<InternalFeedbackPage />} />
                  <Route path="/admin/*" element={<AdminPanel />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/zo-werken-reviews" element={<ReviewPolicyPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/voor-restaurants" element={<VoorRestaurantsPage />} />
                  <Route path="/voor-restaurants/afmelden" element={<RestaurantOptoutPage />} />
                  <Route path="/voor-restaurants/pakketten" element={<PackagesPage />} />
                  {/* Buying and bidding happen outside the app store: the apps show the guest explanation instead. */}
                  <Route path="/voor-restaurants/plekken-en-bieden" element={sellsWebPackages() ? <PlacesExplainedPage /> : <Navigate to="/betaalde-plekken" replace />} />
                  <Route path="/betaalde-plekken" element={<PaidPlacesPage />} />
                  <Route path="/voor-restaurants/bedankt" element={<ThanksPage />} />
                  <Route path="/app/*" element={<AppReturnPage />} />
                  <Route path="/voor-restaurants/:slug" element={<RestaurantInvitePage />} />
                  <Route path="/afmelden" element={<UnsubscribePage />} />
                  <Route path="/nieuwsbrief/afmelden" element={<NewsletterUnsubscribePage />} />
                  <Route path="/claim" element={<ClaimPage />} />
                  <Route path="/claim/:slug" element={<ClaimRestaurantPage />} />
                  <Route path="/for-restaurants" element={<Navigate to="/voor-restaurants" replace />} />
                  <Route path="/add-restaurant" element={<AddRestaurantPage />} />
                  <Route path="/suggest-restaurant" element={<SuggestRestaurantPage />} />
                  <Route path="/favorites" element={<FavoritesPage />} />
                  <Route path="/lists" element={<ListsPage />} />
                  <Route path="/lists/:id" element={<ListDetailPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/account-verwijderen" element={<DeleteAccountPage />} />
                  <Route path="/insights" element={<InsightsPage />} />
                  <Route path="/collections" element={<CollectionsPage />} />
                  <Route path="/collection/:slug" element={<CollectionPage />} />
                  <Route path="/eten" element={<DishCityIndexPage />} />
                  <Route path="/eten/gerecht/:dishSlug" element={<DishPillarPage />} />
                  <Route path="/eten/:slug" element={<DishCityPage />} />
                  <Route path="/eten/:slug/:facet" element={<DishCityPage />} />
                  <Route path="/steden" element={<CityIndexPage />} />
                  <Route path="/steden/:citySlug" element={<CityDetailPage />} />
                  {/* Legacy /stad/* URLs → 301-style redirect to canonical /steden/* */}
                  <Route path="/stad" element={<Navigate to="/steden" replace />} />
                  <Route path="/stad/:citySlug" element={<RedirectStadToSteden />} />
                  <Route path="/menu/:slug" element={<MenuServicePage />} />
                  <Route path="/evenementen" element={<EventsPage />} />
                  <Route path="/evenementen/:eventId" element={<EventDetailPage />} />
                  <Route path="/events" element={<Navigate to="/evenementen" replace />} />
                  <Route path="/vote/:shareCode" element={<VotePage />} />
                  <Route path="/food-match/:code" element={<FoodMatchPage />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
                <NativeSplashGate />
              </Suspense>
            </BrowserRouter>
            </ConfirmProvider>
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </ErrorBoundary>
);

export default App;
