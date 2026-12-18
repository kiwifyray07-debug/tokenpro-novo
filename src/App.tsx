import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { CartProvider } from "@/contexts/CartContext";
import { AuthProvider } from "@/hooks/useAuth";
import { useOneSignal } from "@/hooks/useOneSignal";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Index from "./pages/Index";
import StorePage from "./pages/StorePage";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ResetPassword from "./pages/ResetPassword";
import MyPurchases from "./pages/MyPurchases";
import PurchaseDetails from "./pages/PurchaseDetails";
import PaymentSuccess from "./pages/PaymentSuccess";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminCategories from "./pages/admin/AdminCategories";
import AdminGateways from "./pages/admin/AdminGateways";
import AdminCoupons from "./pages/admin/AdminCoupons";
import ProductForm from "./pages/admin/ProductForm";
import AdminChats from "./pages/admin/AdminChats";
import AdminPurchases from "./pages/admin/AdminPurchases";
import AdminReviews from "./pages/admin/AdminReviews";
import AdminMfaGuard from "./components/admin/AdminMfaGuard";
import Terms from "./pages/Terms";
import Cookies from "./pages/Cookies";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();


// Reset scroll position to top on every route change
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
};

// Layout component with Header and Footer
const MainLayout = () => {
  useOneSignal(); // Initialize OneSignal here where auth context is guaranteed
  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <Header />
      <div className="flex-1">
        <Outlet />
      </div>
      <Footer />
    </div>
  );
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <CartProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                {/* Admin Chats - Full screen layout without Header/Footer */}
                <Route path="/admin/chats" element={<AdminMfaGuard><AdminChats /></AdminMfaGuard>} />

                {/* Auth pages - Without Header/Footer */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/reset-password" element={<ResetPassword />} />

                {/* All other routes with Header/Footer using layout */}
                <Route element={<MainLayout />}>
                  <Route path="/" element={<Index />} />
                  {/* Loja pública por slug */}
                  <Route path="/loja/:slug" element={<StorePage />} />
                  <Route path="/product/:id" element={<ProductDetails />} />
                  <Route path="/cart" element={<Cart />} />
                  <Route path="/my-purchases" element={<MyPurchases />} />
                  <Route path="/purchase/:id" element={<PurchaseDetails />} />
                  <Route path="/payment-success" element={<PaymentSuccess />} />
                  <Route path="/admin" element={<AdminMfaGuard><AdminDashboard /></AdminMfaGuard>} />
                  <Route path="/admin/products" element={<AdminMfaGuard><AdminProducts /></AdminMfaGuard>} />
                  <Route path="/admin/categories" element={<AdminMfaGuard><AdminCategories /></AdminMfaGuard>} />
                  <Route path="/admin/gateways" element={<AdminMfaGuard><AdminGateways /></AdminMfaGuard>} />
                  <Route path="/admin/coupons" element={<AdminMfaGuard><AdminCoupons /></AdminMfaGuard>} />
                  <Route path="/admin/products/new" element={<AdminMfaGuard><ProductForm /></AdminMfaGuard>} />
                  <Route path="/admin/products/:id" element={<AdminMfaGuard><ProductForm /></AdminMfaGuard>} />
                  <Route path="/admin/purchases" element={<AdminMfaGuard><AdminPurchases /></AdminMfaGuard>} />
                  <Route path="/admin/reviews" element={<AdminMfaGuard><AdminReviews /></AdminMfaGuard>} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/cookies" element={<Cookies />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </CartProvider>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;