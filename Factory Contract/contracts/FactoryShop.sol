// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {FactoryNFT} from "./FactoryNFT.sol";

/// @title FactoryShop
/// @notice The shop of one factory-made project. It sells the project's
/// NFTs for the project's ERC-20 token, and it also sells token stock
/// for ETH at a fixed rate so buyers can get tokens to spend.
///
/// The shop owns the NFT contract, which is what lets it mint an NFT
/// to a buyer the moment the payment arrives.
contract FactoryShop is Ownable {
    /// @notice Tokens sold per 1 ETH (both have 18 decimals).
    uint256 public constant TOKENS_PER_ETH = 1000;

    IERC20 public immutable TOKEN;
    FactoryNFT public immutable NFT;
    /// @notice Price of one NFT, in the project's token.
    uint256 public immutable NFT_PRICE;

    event NFTPurchased(address indexed buyer, uint256 indexed tokenId, uint256 price);
    event TokensPurchased(address indexed buyer, uint256 ethAmount, uint256 tokenAmount);

    error FactoryShop__ZeroEth();
    error FactoryShop__InsufficientStock();
    error FactoryShop__PaymentFailed();
    error FactoryShop__EthTransferFailed();

    constructor(address token_, address nft_, uint256 nftPrice_, address owner_) Ownable(owner_) {
        TOKEN = IERC20(token_);
        NFT = FactoryNFT(nft_);
        NFT_PRICE = nftPrice_;
    }

    /// @notice Buy an NFT with the project's token. The buyer must first
    /// approve this shop to spend at least NFT_PRICE tokens.
    /// @param uri Metadata URI for the new NFT.
    /// @return tokenId The minted NFT's tokenId.
    function buyNFT(string memory uri) public returns (uint256 tokenId) {
        bool paid = TOKEN.transferFrom(msg.sender, address(this), NFT_PRICE);
        if (!paid) revert FactoryShop__PaymentFailed();

        tokenId = NFT.mint(msg.sender, uri);
        // The tokenId only exists after minting, so this event cannot
        // be emitted earlier. The NFT contract is this project's own.
        // forge-lint: disable-next-line(reentrancy-events)
        emit NFTPurchased(msg.sender, tokenId, NFT_PRICE);
    }

    /// @notice Buy project tokens from the shop's stock with ETH.
    /// Rate: 1 ETH = 1000 tokens.
    function buyTokens() public payable {
        if (msg.value == 0) revert FactoryShop__ZeroEth();

        uint256 tokenAmount = msg.value * TOKENS_PER_ETH;
        if (TOKEN.balanceOf(address(this)) < tokenAmount) {
            revert FactoryShop__InsufficientStock();
        }

        emit TokensPurchased(msg.sender, msg.value, tokenAmount);

        bool sent = TOKEN.transfer(msg.sender, tokenAmount);
        if (!sent) revert FactoryShop__PaymentFailed();
    }

    /// @notice Owner withdraws the ETH collected from token sales.
    function withdrawETH() public onlyOwner {
        uint256 amount = address(this).balance;
        // The recipient is the shop owner by design.
        // forge-lint: disable-next-line(arbitrary-send-eth)
        (bool ok,) = payable(owner()).call{value: amount}("");
        if (!ok) revert FactoryShop__EthTransferFailed();
    }

    /// @notice Owner withdraws unsold token stock (and NFT payments).
    function withdrawTokens() public onlyOwner {
        uint256 amount = TOKEN.balanceOf(address(this));
        bool sent = TOKEN.transfer(owner(), amount);
        if (!sent) revert FactoryShop__PaymentFailed();
    }
}
