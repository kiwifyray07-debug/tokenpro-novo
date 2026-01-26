import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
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
import ProductForm from "./pages/admin/ProductForm";
import AdminChats from "./pages/admin/AdminChats";
import AdminPurchases from "./pages/admin/AdminPurchases";
import AdminReviews from "./pages/admin/AdminReviews";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// Component to initialize OneSignal for admins - must be inside router context
const OneSignalInitializer = () => {
  // Only call the hook, don't render anything
  // This needs to be a stable component that doesn't cause re-renders
  useOneSignal();
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <CartProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <OneSignalInitializer />
            <Routes>
              {/* Admin Chats - Full screen layout without Header/Footer */}
              <Route path="/admin/chats" element={<AdminChats />} />
              
              {/* Auth pages - Without Header/Footer */}
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              
              {/* All other routes with Header/Footer */}
              <Route path="*" element={
                <div className="min-h-screen flex flex-col">
                  <Header />
                  <div className="flex-1">
                    <Routes>
                      <Route path="/" element={<Index />} />
                      {/* Loja pública por slug */}
                      <Route path="/loja/:slug" element={<StorePage />} />
                      <Route path="/product/:id" element={<ProductDetails />} />
                      <Route path="/cart" element={<Cart />} />
                      <Route path="/my-purchases" element={<MyPurchases />} />
                      <Route path="/purchase/:id" element={<PurchaseDetails />} />
                      <Route path="/payment-success" element={<PaymentSuccess />} />
                      <Route path="/admin" element={<AdminDashboard />} />
                      <Route path="/admin/products" element={<AdminProducts />} />
                      <Route path="/admin/products/new" element={<ProductForm />} />
                      <Route path="/admin/products/:id" element={<ProductForm />} />
                      <Route path="/admin/purchases" element={<AdminPurchases />} />
                      <Route path="/admin/reviews" element={<AdminReviews />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </div>
                  <Footer />
                </div>
              } />
            </Routes>
          </BrowserRouter>
        </CartProvider>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
