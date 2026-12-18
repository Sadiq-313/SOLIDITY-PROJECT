// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqFactory} from "../contracts/SadiqFactory.sol";
import {FactoryToken} from "../contracts/FactoryToken.sol";
import {FactoryNFT} from "../contracts/FactoryNFT.sol";
import {FactoryShop} from "../contracts/FactoryShop.sol";

contract SadiqFactoryTest is Test {
    SadiqFactory internal factory;
    address internal creator = makeAddr("creator");
    address internal buyer = makeAddr("buyer");

    uint256 internal constant NFT_PRICE = 50 ether;

    function setUp() public {
        factory = new SadiqFactory();
    }

    function _createProject()
        internal
        returns (FactoryToken token, FactoryNFT nft, FactoryShop shop)
    {
        vm.prank(creator);
        (address t, address n, address s) =
            factory.createProject("Creator Coin", "CCOIN", "Creator NFT", "CNFT", NFT_PRICE);
        return (FactoryToken(t), FactoryNFT(n), FactoryShop(s));
    }

    function testCreateProjectRecordsAddresses() public {
        (FactoryToken token, FactoryNFT nft, FactoryShop shop) = _createProject();

        assertTrue(address(token) != address(0));
        assertTrue(address(nft) != address(0));
        assertTrue(address(shop) != address(0));
        assertEq(factory.projectCount(), 1);
        assertEq(factory.getProjectCount(creator), 1);

        SadiqFactory.Project[] memory projects = factory.getProjects(creator);
        assertEq(projects[0].token, address(token));
        assertEq(projects[0].nft, address(nft));
        assertEq(projects[0].shop, address(shop));

        assertEq(token.name(), "Creator Coin");
        assertEq(nft.name(), "Creator NFT");
    }

    function testWiringAndStock() public {
        (FactoryToken token, FactoryNFT nft, FactoryShop shop) = _createProject();

        // Shop holds the stock, creator holds the rest.
        assertEq(token.balanceOf(address(shop)), factory.SHOP_STOCK());
        assertEq(
            token.balanceOf(creator), factory.INITIAL_SUPPLY() - factory.SHOP_STOCK()
        );

        // NFT ownership went to the shop, token and shop belong to creator.
        assertEq(nft.owner(), address(shop));
        assertEq(token.owner(), creator);
        assertEq(shop.owner(), creator);
        assertEq(shop.NFT_PRICE(), NFT_PRICE);
    }

    function testBuyerBuysNftThroughShop() public {
        (FactoryToken token, FactoryNFT nft, FactoryShop shop) = _createProject();

        // Creator gives the buyer some tokens to spend.
        vm.prank(creator);
        token.transfer(buyer, 100 ether);

        vm.startPrank(buyer);
        token.approve(address(shop), NFT_PRICE);
        uint256 tokenId = shop.buyNFT("ipfs://creator-nft/1");
        vm.stopPrank();

        assertEq(tokenId, 1);
        assertEq(nft.ownerOf(1), buyer);
        assertEq(nft.tokenURI(1), "ipfs://creator-nft/1");
        assertEq(token.balanceOf(buyer), 100 ether - NFT_PRICE);
        assertEq(token.balanceOf(address(shop)), factory.SHOP_STOCK() + NFT_PRICE);
    }

    function testBuyNftWithoutApprovalReverts() public {
        (FactoryToken token,, FactoryShop shop) = _createProject();

        vm.prank(creator);
        token.transfer(buyer, 100 ether);

        // No approve() call, so the shop cannot take the payment.
        vm.prank(buyer);
        vm.expectRevert();
        shop.buyNFT("ipfs://creator-nft/1");
    }

    function testBuyTokensRate() public {
        (FactoryToken token,, FactoryShop shop) = _createProject();

        vm.deal(buyer, 1 ether);
        vm.prank(buyer);
        shop.buyTokens{value: 0.1 ether}();

        // 1 ETH = 1000 tokens, so 0.1 ETH buys 100 tokens.
        assertEq(token.balanceOf(buyer), 100 ether);
        assertEq(address(shop).balance, 0.1 ether);
        assertEq(token.balanceOf(address(shop)), factory.SHOP_STOCK() - 100 ether);
    }

    function testBuyTokensZeroEthReverts() public {
        (,, FactoryShop shop) = _createProject();

        vm.prank(buyer);
        vm.expectRevert(FactoryShop.FactoryShop__ZeroEth.selector);
        shop.buyTokens{value: 0}();
    }

    function testCreatorCanLaunchSecondProject() public {
        _createProject();
        _createProject();

        assertEq(factory.projectCount(), 2);
        assertEq(factory.getProjectCount(creator), 2);

        SadiqFactory.Project[] memory projects = factory.getProjects(creator);
        assertTrue(projects[0].token != projects[1].token);
        assertTrue(projects[0].shop != projects[1].shop);
    }

    function testZeroNftPriceReverts() public {
        vm.prank(creator);
        vm.expectRevert(SadiqFactory.SadiqFactory__ZeroNftPrice.selector);
        factory.createProject("Creator Coin", "CCOIN", "Creator NFT", "CNFT", 0);
    }
}
