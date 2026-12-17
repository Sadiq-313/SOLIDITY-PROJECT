import { Link, NavLink } from "react-router-dom";
import { Wallet } from "lucide-react";
import { useWallet } from "../hooks/useWallet.jsx";

export default function Navbar() {
  const { account, connect, isSepolia, switchToSepolia, error } = useWallet();
  const short = account ? `${account.slice(0, 6)}...${account.slice(-4)}` : "";

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <span className="brand-mark">S</span> SADIQ
      </Link>
      <nav className="nav-links">
        <NavLink to="/">Home</NavLink>
        <NavLink to="/mint">Mint</NavLink>
        <NavLink to="/collection">Collection</NavLink>
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/about">About</NavLink>
      </nav>
      <div className="wallet-area">
        {account && !isSepolia && (
          <button className="btn btn-warn" onClick={switchToSepolia}>
            Switch to Sepolia
          </button>
        )}
        {account ? (
          <span className="wallet-address">{short}</span>
        ) : (
          <button className="btn btn-primary" onClick={connect}>
            <Wallet size={16} /> Connect Wallet
          </button>
        )}
      </div>
      {error && <p className="nav-error">{error}</p>}
    </header>
  );
}
