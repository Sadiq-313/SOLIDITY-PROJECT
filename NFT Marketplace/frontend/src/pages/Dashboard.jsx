import { useEffect, useState } from "react";
import { ethers } from "ethers";
import { useWallet } from "../hooks/useWallet.jsx";
import { useContracts } from "../hooks/useContracts.js";
import { CONTRACTS, isDeployed } from "../contracts/config";

export default function Dashboard() {
  const { account, provider } = useWallet();
  const contracts = useContracts(provider, account);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    if (!contracts || !isDeployed(CONTRACTS.TokenToNFT)) return;
    (async () => {
      try {
        const [deposited, minted, totalMinted] = await Promise.all([
          contracts.converter.totalSDQDeposited(),
          contracts.converter.totalNFTsMinted(),
          contracts.nft.totalMinted(),
        ]);
        const mine = account
          ? {
              sdq: ethers.formatEther(await contracts.token.balanceOf(account)),
              nfts: (await contracts.nft.balanceOf(account)).toString(),
            }
          : null;
        setStats({
          deposited: ethers.formatEther(deposited),
          minted: minted.toString(),
          totalMinted: totalMinted.toString(),
          mine,
        });
      } catch {
        setStats(null);
      }
    })();
  }, [contracts, account]);

  if (!isDeployed(CONTRACTS.TokenToNFT)) {
    return (
      <div className="card">
        <h2>Dashboard</h2>
        <p className="muted">Contracts are not deployed yet. Run the deploy script first.</p>
      </div>
    );
  }

  return (
    <div>
      <h2>Dashboard</h2>
      <div className="grid grid-3">
        <div className="card">
          <div className="stat-value">{stats ? stats.deposited : "—"}</div>
          <div className="stat-label">Total SDQ deposited</div>
        </div>
        <div className="card">
          <div className="stat-value">{stats ? stats.minted : "—"}</div>
          <div className="stat-label">NFTs minted via converter</div>
        </div>
        <div className="card">
          <div className="stat-value">{stats ? stats.totalMinted : "—"}</div>
          <div className="stat-label">Total NFTs minted</div>
        </div>
        <div className="card">
          <div className="stat-value">{stats?.mine ? stats.mine.sdq : "—"}</div>
          <div className="stat-label">Your SDQ balance</div>
        </div>
        <div className="card">
          <div className="stat-value">{stats?.mine ? stats.mine.nfts : "—"}</div>
          <div className="stat-label">Your NFTs</div>
        </div>
        <div className="card">
          <div className="stat-value">10 SDQ</div>
          <div className="stat-label">Price per NFT · max 10 per purchase</div>
        </div>
      </div>
    </div>
  );
}
