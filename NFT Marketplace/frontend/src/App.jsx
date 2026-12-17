import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Home from "./pages/Home.jsx";
import Mint from "./pages/Mint.jsx";
import Collection from "./pages/Collection.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import About from "./pages/About.jsx";
import { WalletProvider } from "./hooks/useWallet.jsx";

export default function App() {
  return (
    <WalletProvider>
      <div className="app">
        <Navbar />
        <main className="container">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/mint" element={<Mint />} />
            <Route path="/collection" element={<Collection />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/about" element={<About />} />
          </Routes>
        </main>
        <footer className="footer">
          SADIQ — Turn Tokens Into Your Own Digital Ownership · Sepolia Testnet · Not financial advice
        </footer>
      </div>
    </WalletProvider>
  );
}
