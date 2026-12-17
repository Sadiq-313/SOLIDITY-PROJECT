import { useEffect, useState } from "react";
import { ethers } from "ethers";
import { useWallet } from "../hooks/useWallet.jsx";
import { useContracts } from "../hooks/useContracts.js";
import { CONTRACTS, MAX_PER_PURCHASE, PRICE_PER_NFT_SDQ, isDeployed } from "../contracts/config";

export default function Mint() {
  const { account, provider, connect, isSepolia, switchToSepolia } = useWallet();
  const contracts = useContracts(provider, account);
  const [quantity, setQuantity] = useState(1);
  const [balance, setBalance] = useState("0");
  const [status, setStatus] = useState("");
  const [txHash, setTxHash] = useState("");
  const [busy, setBusy] = useState(false);

  const required = quantity * PRICE_PER_NFT_SDQ;

  useEffect(() => {
    if (!contracts || !account) return;
    contracts.token.balanceOf(account)
      .then((b) => setBalance(ethers.formatEther(b)))
      .catch(() => setBalance("0"));
  }, [contracts, account]);

  const changeQty = (delta) => {
    setQuantity((q) => Math.min(MAX_PER_PURCHASE, Math.max(1, q + delta)));
  };

  async function approveAndPurchase() {
    if (!contracts) return;
    setBusy(true);
    setStatus("");
    setTxHash("");
    try {
      const signer = await provider.getSigner();
      const token = contracts.token.connect(signer);
      const converter = contracts.converter.connect(signer);
      const amount = ethers.parseEther(String(required));

      setStatus("Step 1 of 2: approving SDQ — confirm in MetaMask…");
      const approveTx = await token.approve(CONTRACTS.TokenToNFT, amount);
      await approveTx.wait();

      setStatus("Step 2 of 2: purchasing NFT — confirm in MetaMask…");
      const buyTx = await converter.purchase(quantity);
      setTxHash(buyTx.hash);
      await buyTx.wait();
      setStatus(`Done! ${quantity} Sadiq Genesis NFT(s) minted to your wallet.`);
      const b = await contracts.token.balanceOf(account);
      setBalance(ethers.formatEther(b));
    } catch (err) {
      setStatus(`Failed: ${err?.reason || err?.message || "transaction rejected"}`);
    } finally {
      setBusy(false);
    }
  }

  if (!account) {
    return (
      <div className="card">
        <h2>Mint</h2>
        <p className="muted">Connect your wallet first to mint a Sadiq Genesis NFT.</p>
        <button className="btn btn-primary" onClick={connect}>Connect Wallet</button>
      </div>
    );
  }

  if (!isSepolia) {
    return (
      <div className="card">
        <h2>Wrong network</h2>
        <p className="muted">This app runs on Sepolia (Chain ID 11155111).</p>
        <button className="btn btn-warn" onClick={switchToSepolia}>Switch to Sepolia</button>
      </div>
    );
  }

  if (!isDeployed(CONTRACTS.TokenToNFT)) {
    return (
      <div className="card">
        <h2>Contracts not deployed yet</h2>
        <p className="muted">
          Deploy the contracts first (<code>npx hardhat run scripts/deploy.js --network sepolia</code>)
          so the frontend has real contract addresses.
        </p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Mint a Sadiq Genesis NFT</h2>
      <p className="muted">Your SDQ balance: <strong>{balance} SDQ</strong></p>
      <div className="qty-row">
        <button className="btn btn-outline" onClick={() => changeQty(-1)} disabled={busy}>−</button>
        <strong>{quantity} NFT{quantity > 1 ? "s" : ""}</strong>
        <button className="btn btn-outline" onClick={() => changeQty(1)} disabled={busy}>+</button>
        <span className="muted">Max {MAX_PER_PURCHASE} per transaction</span>
      </div>
      <p>Cost: <strong>{required} SDQ</strong> ({quantity} × {PRICE_PER_NFT_SDQ} SDQ)</p>
      <button
        className="btn btn-primary"
        onClick={approveAndPurchase}
        disabled={busy || Number(balance) < required}
      >
        {busy ? "Working…" : "Approve & Purchase"}
      </button>
      {Number(balance) < required && (
        <p className="error">Not enough SDQ. Ask the deployer to send you SDQ first.</p>
      )}
      {status && <p className={status.startsWith("Done") ? "success" : "muted"}>{status}</p>}
      {txHash && (
        <p>
          <a href={`https://sepolia.etherscan.io/tx/${txHash}`} target="_blank" rel="noreferrer">
            View transaction on Etherscan
          </a>
        </p>
      )}
    </div>
  );
}
