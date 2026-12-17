// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./SadiqNFT.sol";

/// @title TokenToNFT
/// @notice Converts SDQ tokens into Sadiq Genesis NFTs.
/// @dev Conversion rate: 10 SDQ = 1 NFT. At most 10 NFTs per transaction.
///      The buyer must first approve this contract to spend their SDQ.
///      Minting is atomic: SDQ is taken and NFTs are minted in one call.
contract TokenToNFT is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable sdqToken;
    SadiqNFT public immutable nftContract;

    uint256 public constant PRICE_PER_NFT = 10 * 10 ** 18; // 10 SDQ
    uint256 public constant MAX_PER_PURCHASE = 10;

    uint256 public totalSDQDeposited;
    uint256 public totalNFTsMinted;
    string public baseTokenURI;

    event Purchase(
        address indexed buyer,
        uint256 indexed quantity,
        uint256 totalPaid,
        uint256[] tokenIds,
        uint256 timestamp
    );
    event BaseURIUpdated(string newBaseURI);

    constructor(address _sdqToken, address _nftContract) Ownable(msg.sender) {
        require(_sdqToken != address(0), "TokenToNFT: token address is zero");
        require(_nftContract != address(0), "TokenToNFT: NFT address is zero");
        sdqToken = IERC20(_sdqToken);
        nftContract = SadiqNFT(_nftContract);
        baseTokenURI = "https://sadiq.example/metadata/";
    }

    /// @notice Buy `quantity` NFTs by depositing SDQ.
    /// @dev Requires a prior ERC-20 approval of quantity * PRICE_PER_NFT.
    function purchase(uint256 quantity) external nonReentrant {
        require(quantity > 0, "TokenToNFT: quantity must be above zero");
        require(quantity <= MAX_PER_PURCHASE, "TokenToNFT: quantity above maximum (10)");

        uint256 totalCost = quantity * PRICE_PER_NFT;

        // Take the SDQ first (checks-effects-interactions).
        sdqToken.safeTransferFrom(msg.sender, address(this), totalCost);
        totalSDQDeposited += totalCost;

        uint256[] memory tokenIds = new uint256[](quantity);
        for (uint256 i = 0; i < quantity; i++) {
            string memory uri = string(
                abi.encodePacked(baseTokenURI, _uintToString(nftContract.nextTokenId()))
            );
            uint256 tokenId = nftContract.safeMint(msg.sender, uri);
            tokenIds[i] = tokenId;
            totalNFTsMinted += 1;
        }

        emit Purchase(msg.sender, quantity, totalCost, tokenIds, block.timestamp);
    }

    /// @notice Change the metadata base URI (owner only).
    function setBaseURI(string calldata newBaseURI) external onlyOwner {
        baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
    }

    /// @notice Withdraw SDQ collected by this contract (owner only).
    function withdrawTokens(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "TokenToNFT: recipient is zero");
        sdqToken.safeTransfer(to, amount);
    }

    /// @notice SDQ needed to buy `quantity` NFTs.
    function getRequiredAmount(uint256 quantity) external pure returns (uint256) {
        return quantity * PRICE_PER_NFT;
    }

    function _uintToString(uint256 value) internal pure returns (string memory) {
        if (value == 0) {
            return "0";
        }
        uint256 digits;
        uint256 temp = value;
        while (temp != 0) {
            digits += 1;
            temp /= 10;
        }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            digits -= 1;
            buffer[digits] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
        return string(buffer);
    }
}
