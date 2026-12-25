import { useEffect, useRef, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Link } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";

// Pages
import Landing from "./pages/Landing";
import KnowledgeHub from "./pages/KnowledgeHub";
import Terminology from "./pages/Terminology";
import PackFinder from "./pages/PackFinder";
import Marketplace from "./pages/Marketplace";
import ListingDetail from "./pages/ListingDetail";
import CreateListing from "./pages/CreateListing";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AuthCallback from "./pages/AuthCallback";
import PaymentSuccess from "./pages/PaymentSuccess";
import FanaticChat from "./pages/FanaticChat";
import Analyzer from "./pages/Analyzer";
import Predictor from "./pages/Predictor";
import Admin from "./pages/Admin";
import AdminLogin from "./pages/AdminLogin";
import DisplayCase from "./pages/DisplayCase";
import PublicGallery from "./pages/PublicGallery";
import PublicBinder from "./pages/PublicBinder";
import BoxesIndex from "./pages/BoxesIndex";
import BoxDetail from "./pages/BoxDetail";
import { routes } from "./routes";

// Components
import FanaticBot from "./components/FanaticBot";
import DethroneBanner from "./components/DethroneBanner";

// Context
import { AuthProvider } from "./context/AuthContext";

const routeElements = {
  home: <Landing />,
  hub: <KnowledgeHub />,
  terminology: <Terminology />,
  packs: <PackFinder />,
  marketplace: <Marketplace />,
  listing: <ListingDetail />,
  sell: <CreateListing />,
  vault: <Profile />,
  login: <Login />,
  register: <Register />,
  authCallback: <AuthCallback />,
  paymentSuccess: <PaymentSuccess />,
  chat: <FanaticChat />,
  analyzer: <Analyzer />,
  boxes: <BoxesIndex />,
  box: <BoxDetail />,
  predictor: <Predictor />,
  admin: <Admin />,
  adminLogin: <AdminLogin />,
  case: <DisplayCase />,
  binders: <PublicGallery />,
  binder: <PublicBinder />,
};

function AppRouter() {
  const location = useLocation();
  
  // Check URL fragment for session_id synchronously during render
  if (location.hash?.includes('session_id=')) {
    return <AuthCallback />;
  }
  
  return (
    <Routes>
      {routes.map((route) => (
        <Route key={route.id} path={route.path} element={routeElements[route.id]} />
      ))}
    </Routes>
  );
}

function App() {
  return (
    <div className="App min-h-screen bg-[#050505]">
      <BrowserRouter>
        <AuthProvider>
          <DethroneBanner />
          <AppRouter />
          <FanaticBot />
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
