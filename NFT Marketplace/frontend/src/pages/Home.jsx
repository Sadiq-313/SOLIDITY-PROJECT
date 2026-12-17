import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Coins, Sparkles, ShieldCheck, ArrowRight } from "lucide-react";

export default function Home() {
  return (
    <div>
      <section className="hero">
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          Turn Tokens Into <span>Your Own Digital Ownership</span>
        </motion.h1>
        <p>
          SADIQ is a token-to-NFT platform on Sepolia. Deposit SDQ tokens and
          receive a unique Sadiq Genesis NFT in your wallet. No marketplace
          fees, no middleman — just <strong>10 SDQ = 1 NFT</strong>.
        </p>
        <div className="hero-actions">
          <Link className="btn btn-primary" to="/mint">
            Mint an NFT <ArrowRight size={16} />
          </Link>
          <Link className="btn btn-outline" to="/about">How it works</Link>
        </div>
      </section>

      <section className="grid grid-3">
        <div className="card">
          <Coins size={28} color="#22d3ee" />
          <h3>10 SDQ = 1 NFT</h3>
          <p className="muted">A fixed, transparent rate. Up to 10 NFTs in a single transaction.</p>
        </div>
        <div className="card">
          <Sparkles size={28} color="#2dd4bf" />
          <h3>Unique Genesis NFTs</h3>
          <p className="muted">Every mint gets the next sequential token ID, starting from 1, with its own metadata URI.</p>
        </div>
        <div className="card">
          <ShieldCheck size={28} color="#22d3ee" />
          <h3>Safe by design</h3>
          <p className="muted">OpenZeppelin contracts, ReentrancyGuard, and minting restricted to the converter contract.</p>
        </div>
      </section>
    </div>
  );
}
