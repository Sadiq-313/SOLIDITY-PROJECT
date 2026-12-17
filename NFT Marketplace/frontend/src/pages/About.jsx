export default function About() {
  return (
    <div className="card">
      <h2>How SADIQ works</h2>
      <p className="muted">
        SADIQ is a learning project on the Sepolia testnet. It has three smart
        contracts that work together:
      </p>
      <ol>
        <li>
          <strong>SadiqToken (SDQ)</strong> — a standard ERC-20 token. 500,000 SDQ
          are minted to the deployer, who distributes them to test users.
        </li>
        <li>
          <strong>SadiqNFT (SGNFT)</strong> — an ERC-721 NFT collection. Only its
          owner can mint, and ownership is transferred to the converter after
          deployment, so NFTs can only be created by buying them.
        </li>
        <li>
          <strong>TokenToNFT</strong> — the converter. You approve it to spend your
          SDQ, call <code>purchase(quantity)</code>, and it takes 10 SDQ per NFT
          and mints that many Genesis NFTs to your wallet in one transaction.
        </li>
      </ol>
      <h3>Security notes</h3>
      <ul className="muted">
        <li>Contracts use OpenZeppelin ERC-20 / ERC-721, Ownable and ReentrancyGuard.</li>
        <li>No private keys are stored in the code or the frontend.</li>
        <li>This is a testnet project. Do not use it on mainnet without a professional audit.</li>
      </ul>
    </div>
  );
}
