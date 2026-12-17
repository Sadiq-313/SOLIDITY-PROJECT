// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqCoin} from "../contracts/SadiqCoin.sol";

contract SadiqCoinTest is Test {
    SadiqCoin internal token;
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal spender = makeAddr("spender");

    function setUp() public {
        // Test contract deployer hai, is liye owner bhi yehi hai
        // aur initial supply bhi isi ke paas hai.
        token = new SadiqCoin();
    }

    function testInitialSupplyGoesToOwner() public view {
        assertEq(token.totalSupply(), token.INITIAL_SUPPLY());
        assertEq(token.balanceOf(address(this)), token.INITIAL_SUPPLY());
        assertEq(token.owner(), address(this));
    }

    function testTransfer() public {
        token.transfer(alice, 100 ether);

        vm.prank(alice);
        token.transfer(bob, 25 ether);

        assertEq(token.balanceOf(alice), 75 ether);
        assertEq(token.balanceOf(bob), 25 ether);
    }

    function testApproveAndTransferFrom() public {
        token.transfer(alice, 100 ether);

        vm.prank(alice);
        token.approve(spender, 10 ether);

        vm.prank(spender);
        token.transferFrom(alice, bob, 7 ether);

        assertEq(token.balanceOf(bob), 7 ether);
        assertEq(token.allowance(alice, spender), 3 ether);
    }

    function testTransferFromAboveAllowanceReverts() public {
        token.transfer(alice, 100 ether);

        vm.prank(alice);
        token.approve(spender, 5 ether);

        vm.prank(spender);
        vm.expectRevert();
        token.transferFrom(alice, bob, 6 ether);
    }

    function testOnlyOwnerCanMint() public {
        vm.prank(alice);
        vm.expectRevert();
        token.mint(alice, 1 ether);
    }

    function testMintUpToCap() public {
        uint256 room = token.MAX_SUPPLY() - token.totalSupply();
        token.mint(alice, room);
        assertEq(token.totalSupply(), token.MAX_SUPPLY());
    }

    function testMintBeyondCapReverts() public {
        uint256 room = token.MAX_SUPPLY() - token.totalSupply();
        vm.expectRevert(SadiqCoin.SadiqCoin__CapExceeded.selector);
        token.mint(alice, room + 1);
    }

    function testBurn() public {
        token.transfer(alice, 100 ether);

        vm.prank(alice);
        token.burn(40 ether);

        assertEq(token.balanceOf(alice), 60 ether);
        assertEq(token.totalSupply(), token.INITIAL_SUPPLY() - 40 ether);
    }
}
