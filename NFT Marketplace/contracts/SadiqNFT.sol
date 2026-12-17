// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title SadiqNFT
/// @notice ERC-721 collection for Sadiq Genesis NFTs.
/// @dev Only the owner may mint. After deployment, ownership is handed
///      to the TokenToNFT contract so NFTs can only be created by buying
///      them with SDQ. Token IDs start at 1.
contract SadiqNFT is ERC721URIStorage, Ownable {
    uint256 private _nextTokenId;

    event NFTMinted(address indexed to, uint256 indexed tokenId, string tokenURI);

    constructor() ERC721("Sadiq Genesis NFT", "SGNFT") Ownable(msg.sender) {
        _nextTokenId = 1;
    }

    /// @notice Mint one NFT to `to` with the given metadata URI.
    function safeMint(address to, string memory uri) external onlyOwner returns (uint256) {
        uint256 tokenId = _nextTokenId;
        _nextTokenId += 1;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        emit NFTMinted(to, tokenId, uri);
        return tokenId;
    }

    /// @notice The ID the next mint will use.
    function nextTokenId() external view returns (uint256) {
        return _nextTokenId;
    }

    /// @notice How many NFTs have been minted so far.
    function totalMinted() external view returns (uint256) {
        return _nextTokenId - 1;
    }
}
