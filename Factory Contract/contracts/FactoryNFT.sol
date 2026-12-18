// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title FactoryNFT
/// @notice Simple ERC-721 collection deployed by SadiqFactory for each
/// new project. After creation the factory hands ownership to the
/// project's shop, so only the shop can mint — buyers get an NFT when
/// they pay the shop in the project's token.
contract FactoryNFT is ERC721, ERC721URIStorage, Ownable {
    /// @notice Next tokenId to mint. The first NFT is #1.
    uint256 private _nextTokenId = 1;

    constructor(string memory name_, string memory symbol_, address owner_)
        ERC721(name_, symbol_)
        Ownable(owner_)
    {}

    /// @notice Only the owner (the shop) can mint.
    function mint(address to, string memory uri) public onlyOwner returns (uint256 tokenId) {
        tokenId = _nextTokenId;
        _nextTokenId = tokenId + 1;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
    }

    /// @notice How many NFTs have been minted so far.
    function totalMinted() public view returns (uint256) {
        return _nextTokenId - 1;
    }

    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
