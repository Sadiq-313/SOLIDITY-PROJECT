// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {SadiqCounterV1} from "../contracts/SadiqCounterV1.sol";
import {SadiqCounterV2} from "../contracts/SadiqCounterV2.sol";

contract SadiqCounterTest is Test {
    SadiqCounterV1 internal counter; // proxy, seen through the V1 interface
    address internal owner = makeAddr("owner");
    address internal user = makeAddr("user");

    function setUp() public {
        SadiqCounterV1 implementation = new SadiqCounterV1();
        bytes memory initData =
            abi.encodeWithSelector(SadiqCounterV1.initialize.selector, owner, 10);
        ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);
        counter = SadiqCounterV1(address(proxy));
    }

    function _upgradeToV2(uint256 step) internal returns (SadiqCounterV2) {
        SadiqCounterV2 implementationV2 = new SadiqCounterV2();
        bytes memory initV2Data =
            abi.encodeWithSelector(SadiqCounterV2.initializeV2.selector, step);
        vm.prank(owner);
        counter.upgradeToAndCall(address(implementationV2), initV2Data);
        return SadiqCounterV2(address(counter));
    }

    function testInitializeSetsOwnerAndCount() public view {
        assertEq(counter.owner(), owner);
        assertEq(counter.count(), 10);
        assertEq(counter.version(), 1);
    }

    function testIncrementAndSetCount() public {
        vm.prank(user);
        counter.increment();
        assertEq(counter.count(), 11);

        vm.prank(owner);
        counter.setCount(100);
        assertEq(counter.count(), 100);
    }

    function testSetCountOnlyOwner() public {
        vm.prank(user);
        vm.expectRevert(SadiqCounterV1.SadiqCounter__NotOwner.selector);
        counter.setCount(999);
    }

    function testCannotInitializeTwice() public {
        vm.expectRevert();
        counter.initialize(user, 0);
    }

    function testImplementationCannotBeInitialized() public {
        SadiqCounterV1 implementation = new SadiqCounterV1();
        vm.expectRevert();
        implementation.initialize(owner, 0);
    }

    function testUpgradePreservesStorage() public {
        vm.prank(user);
        counter.increment(); // 10 -> 11

        SadiqCounterV2 counterV2 = _upgradeToV2(5);

        // Same proxy address, same data, new version.
        assertEq(address(counterV2), address(counter));
        assertEq(counterV2.count(), 11);
        assertEq(counterV2.owner(), owner);
        assertEq(counterV2.version(), 2);
        assertEq(counterV2.step(), 5);
    }

    function testV2Functions() public {
        SadiqCounterV2 counterV2 = _upgradeToV2(5);

        vm.prank(user);
        counterV2.increment(); // 10 + step 5
        assertEq(counterV2.count(), 15);

        vm.prank(user);
        counterV2.decrement(); // 15 - 5
        assertEq(counterV2.count(), 10);

        vm.prank(user);
        counterV2.incrementBy(40);
        assertEq(counterV2.count(), 50);
    }

    function testOnlyOwnerCanUpgrade() public {
        SadiqCounterV2 implementationV2 = new SadiqCounterV2();
        vm.prank(user);
        vm.expectRevert(SadiqCounterV1.SadiqCounter__NotOwner.selector);
        counter.upgradeToAndCall(address(implementationV2), "");
    }
}
