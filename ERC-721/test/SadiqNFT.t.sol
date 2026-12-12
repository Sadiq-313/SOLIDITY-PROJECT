// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqNFT} from "../contracts/SadiqNFT.sol";

contract SadiqNFTTest is Test {
    SadiqNFT internal nft;
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal spender = makeAddr("spender");

    function setUp() public {
        // Test contract deployer hai, is liye owner bhi yehi hai.
        // Collection limit 100 rakhi hai.
        nft = new SadiqNFT(100);
    }

    function testMintTwoDistinctNfts() public {
        uint256 id1 = nft.mint(alice, "ipfs://sadiq-nft/1");
        uint256 id2 = nft.mint(alice, "ipfs://sadiq-nft/2");

        assertEq(id1, 1);
        assertEq(id2, 2);
        assertEq(nft.ownerOf(1), alice);
        assertEq(nft.ownerOf(2), alice);
        assertEq(nft.balanceOf(alice), 2);
        assertEq(nft.tokenURI(1), "ipfs://sadiq-nft/1");
        assertEq(nft.totalMinted(), 2);
    }

    function testOnlyOwnerCanMint() public {
        vm.prank(alice);
        vm.expectRevert();
        nft.mint(alice, "ipfs://sadiq-nft/x");
    }

    function testTransferByOwner() public {
        nft.mint(alice, "ipfs://sadiq-nft/1");

        vm.prank(alice);
        nft.transferFrom(alice, bob, 1);

        assertEq(nft.ownerOf(1), bob);
        assertEq(nft.balanceOf(alice), 0);
        assertEq(nft.balanceOf(bob), 1);
    }

    function testUnauthorizedTransferReverts() public {
        nft.mint(alice, "ipfs://sadiq-nft/1");

        // Bob na malik hai, na approved - transfer revert hoga
        vm.prank(bob);
        vm.expectRevert();
        nft.transferFrom(alice, bob, 1);
    }

    function testApproveAndTransferFrom() public {
        nft.mint(alice, "ipfs://sadiq-nft/1");

        vm.prank(alice);
        nft.approve(spender, 1);

        vm.prank(spender);
        nft.transferFrom(alice, bob, 1);

        assertEq(nft.ownerOf(1), bob);
    }

    function testOperatorCanTransferAll() public {
        nft.mint(alice, "ipfs://sadiq-nft/1");
        nft.mint(alice, "ipfs://sadiq-nft/2");

        vm.prank(alice);
        nft.setApprovalForAll(spender, true);

        vm.startPrank(spender);
        nft.transferFrom(alice, bob, 1);
        nft.transferFrom(alice, bob, 2);
        vm.stopPrank();

        assertEq(nft.balanceOf(bob), 2);
    }

    function testBurn() public {
        nft.mint(alice, "ipfs://sadiq-nft/1");

        vm.prank(alice);
        nft.burn(1);

        assertEq(nft.balanceOf(alice), 0);
        vm.expectRevert();
        nft.ownerOf(1);
    }

    function testPauseBlocksTransferAndMint() public {
        nft.mint(alice, "ipfs://sadiq-nft/1");

        nft.pause();

        vm.prank(alice);
        vm.expectRevert();
        nft.transferFrom(alice, bob, 1);

        vm.expectRevert();
        nft.mint(alice, "ipfs://sadiq-nft/2");

        nft.unpause();

        vm.prank(alice);
        nft.transferFrom(alice, bob, 1);
        assertEq(nft.ownerOf(1), bob);
    }

    function testMintToZeroAddressReverts() public {
        vm.expectRevert();
        nft.mint(address(0), "ipfs://sadiq-nft/1");
    }

    function testCollectionLimit() public {
        SadiqNFT small = new SadiqNFT(2);
        small.mint(alice, "ipfs://sadiq-nft/1");
        small.mint(alice, "ipfs://sadiq-nft/2");

        vm.expectRevert(SadiqNFT.SadiqNFT__CollectionFull.selector);
        small.mint(alice, "ipfs://sadiq-nft/3");
    }
}
