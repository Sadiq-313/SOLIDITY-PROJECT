// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import {ERC721Burnable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Burnable.sol";
import {ERC721Pausable} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721Pausable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title SadiqNFT (SNFT)
/// @notice Bilkul naya ERC-721 NFT project.
/// Har NFT unique hai, har ek ka apna tokenId aur apna metadata URI hai.
/// Sirf owner mint kar sakta hai, collection ki ek fixed limit hai,
/// owner emergency mein transfers pause kar sakta hai, aur NFT ka malik
/// apna NFT burn kar sakta hai.
contract SadiqNFT is ERC721, ERC721URIStorage, ERC721Burnable, ERC721Pausable, Ownable {
    /// @notice Collection mein zyada se zyada itne NFT ban sakte hain.
    uint256 public immutable MAX_SUPPLY;

    /// @notice Agla tokenId jo mint hoga. Pehla NFT #1 hoga.
    uint256 private _nextTokenId = 1;

    error SadiqNFT__CollectionFull();
    error SadiqNFT__ZeroMaxSupply();

    constructor(uint256 maxSupply_) ERC721("Sadiq NFT", "SNFT") Ownable(msg.sender) {
        if (maxSupply_ == 0) revert SadiqNFT__ZeroMaxSupply();
        MAX_SUPPLY = maxSupply_;
    }

    /// @notice Sirf owner mint kar sakta hai. Har NFT ko us ka metadata
    /// URI milta hai (image/details ka link, masalan ipfs://...).
    /// @return tokenId Naye NFT ka tokenId.
    function mint(address to, string memory uri) public onlyOwner returns (uint256 tokenId) {
        tokenId = _nextTokenId;
        if (tokenId > MAX_SUPPLY) revert SadiqNFT__CollectionFull();
        _nextTokenId = tokenId + 1;
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
    }

    /// @notice Ab tak kitne NFT mint ho chuke hain.
    function totalMinted() public view returns (uint256) {
        return _nextTokenId - 1;
    }

    /// @notice Emergency mein saari transfers aur mint rok do.
    function pause() public onlyOwner {
        _pause();
    }

    /// @notice Pause khatam karo, sab dobara chalne lagega.
    function unpause() public onlyOwner {
        _unpause();
    }

    // ===== OpenZeppelin ke required overrides =====

    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Pausable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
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
