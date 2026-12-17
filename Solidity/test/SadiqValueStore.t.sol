// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Test} from "forge-std/Test.sol";
import {SadiqValueStore} from "../contracts/SadiqValueStore.sol";

contract SadiqValueStoreTest is Test {
    SadiqValueStore internal store;
    address internal alice = makeAddr("alice");

    // Same event signature as the contract, needed for vm.expectEmit.
    event ValueUpdated(address indexed user, uint256 previousValue, uint256 newValue);

    function setUp() public {
        store = new SadiqValueStore(10);
    }

    function testInitialValue() public view {
        assertEq(store.getValue(), 10);
        assertEq(store.updateCount(), 0);
    }

    function testUpdateValue() public {
        store.updateValue(42);
        assertEq(store.getValue(), 42);
    }

    function testUpdateEmitsEvent() public {
        vm.expectEmit(true, false, false, true, address(store));
        emit ValueUpdated(alice, 10, 42);

        vm.prank(alice);
        store.updateValue(42);
    }

    function testUpdateCountIncrements() public {
        store.updateValue(20);
        assertEq(store.updateCount(), 1);

        store.updateValue(30);
        assertEq(store.updateCount(), 2);
    }

    function testMultipleUpdates() public {
        store.updateValue(1);
        store.updateValue(2);
        vm.prank(alice);
        store.updateValue(3);

        assertEq(store.getValue(), 3);
        assertEq(store.updateCount(), 3);
    }
}
