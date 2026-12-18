// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {FactoryToken} from "./FactoryToken.sol";
import {FactoryNFT} from "./FactoryNFT.sol";
import {FactoryShop} from "./FactoryShop.sol";

/// @title SadiqFactory
/// @notice One transaction launches a complete project: an ERC-20
/// token, an ERC-721 NFT collection and a shop that sells the NFTs
/// for the token.
///
/// How createProject wires everything together:
/// 1. Deploys the token with 1,000,000 supply minted to the factory.
/// 2. Deploys the NFT collection, owned by the factory for a moment.
/// 3. Deploys the shop (owned by the creator).
/// 4. Hands NFT ownership to the shop, so only the shop can mint.
/// 5. Funds the shop with 100,000 tokens of stock to sell for ETH,
///    sends the remaining 900,000 to the creator, and hands token
///    ownership to the creator.
contract SadiqFactory {
    uint256 public constant INITIAL_SUPPLY = 1_000_000 ether;
    uint256 public constant SHOP_STOCK = 100_000 ether;

    struct Project {
        address token;
        address nft;
        address shop;
    }

    mapping(address => Project[]) private _projectsByCreator;

    /// @notice Total projects ever created through this factory.
    uint256 public projectCount;

    event ProjectCreated(
        address indexed creator, address token, address nft, address shop
    );

    error SadiqFactory__ZeroNftPrice();
    error SadiqFactory__TransferFailed();

    /// @notice Launch a new token + NFT + shop project.
    /// @param nftPrice Price of one NFT in the project's token
    /// (18 decimals, e.g. 50 ether = 50 tokens).
    function createProject(
        string memory tokenName,
        string memory tokenSymbol,
        string memory nftName,
        string memory nftSymbol,
        uint256 nftPrice
    ) public returns (address token, address nft, address shop) {
        if (nftPrice == 0) revert SadiqFactory__ZeroNftPrice();

        FactoryToken tokenContract =
            new FactoryToken(tokenName, tokenSymbol, INITIAL_SUPPLY, address(this));
        FactoryNFT nftContract = new FactoryNFT(nftName, nftSymbol, address(this));
        FactoryShop shopContract =
            new FactoryShop(address(tokenContract), address(nftContract), nftPrice, msg.sender);

        token = address(tokenContract);
        nft = address(nftContract);
        shop = address(shopContract);

        _projectsByCreator[msg.sender].push(Project(token, nft, shop));
        projectCount++;
        // The addresses only exist after the deployments above; if any
        // later step reverts, this event is rolled back with the rest.
        // forge-lint: disable-next-line(reentrancy-events)
        emit ProjectCreated(msg.sender, token, nft, shop);

        // Only the shop may mint NFTs.
        nftContract.transferOwnership(shop);

        // Fund the shop's token stock, send the rest to the creator,
        // then hand token ownership to the creator.
        if (!tokenContract.transfer(shop, SHOP_STOCK)) {
            revert SadiqFactory__TransferFailed();
        }
        if (!tokenContract.transfer(msg.sender, INITIAL_SUPPLY - SHOP_STOCK)) {
            revert SadiqFactory__TransferFailed();
        }
        tokenContract.transferOwnership(msg.sender);
    }

    /// @notice All projects created by an address.
    function getProjects(address creator) public view returns (Project[] memory) {
        return _projectsByCreator[creator];
    }

    /// @notice How many projects an address has created.
    function getProjectCount(address creator) public view returns (uint256) {
        return _projectsByCreator[creator].length;
    }
}
