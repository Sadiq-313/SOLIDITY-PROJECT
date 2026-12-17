import { useEffect, useState } from "react";
import { useWallet } from "../hooks/useWallet.jsx";
import { useContracts } from "../hooks/useContracts.js";
import { CONTRACTS, isDeployed } from "../contracts/config";

export default function Collection() {
  const { account, provider, connect } = useWallet();
  const contracts = useContracts(provider, account);
  const [nfts, setNfts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!contracts || !account || !isDeployed(CONTRACTS.SadiqNFT)) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const total = Number(await contracts.nft.totalMinted());
        const owned = [];
        // SadiqNFT has no enumeration, so scan minted IDs and check ownerOf.
        for (let id = 1; id <= total; id++) {
          const owner = await contracts.nft.ownerOf(id);
          if (owner.toLowerCase() === account.toLowerCase()) {
            const uri = await contracts.nft.tokenURI(id);
            owned.push({ id, uri });
          }
        }
        if (!cancelled) setNfts(owned);
      } catch {
        if (!cancelled) setNfts([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [contracts, account]);

  if (!account) {
    return (
      <div className="card">
        <h2>Your Collection</h2>
        <p className="muted">Connect your wallet to see your Sadiq Genesis NFTs.</p>
        <button className="btn btn-primary" onClick={connect}>Connect Wallet</button>
      </div>
    );
  }

  return (
    <div>
      <h2>Your Collection</h2>
      {loading && <p className="muted">Loading your NFTs…</p>}
      {!loading && nfts.length === 0 && (
        <p className="muted">No NFTs yet. Mint one from the Mint page — 10 SDQ = 1 NFT.</p>
      )}
      <div className="nft-grid">
        {nfts.map((n) => (
          <div className="nft-card" key={n.id}>
            <div className="nft-art">#{n.id}</div>
            <h3>Sadiq Genesis #{n.id}</h3>
            <p className="muted">{n.uri}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
