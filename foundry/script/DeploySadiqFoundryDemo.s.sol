// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {SadiqFoundryDemo} from "../contracts/SadiqFoundryDemo.sol";

contract DeploySadiqFoundryDemo is Script {
    uint256 public constant INITIAL_NUMBER = 10;

    function run() external returns (SadiqFoundryDemo demo) {
        vm.startBroadcast();
        demo = new SadiqFoundryDemo(INITIAL_NUMBER);
        vm.stopBroadcast();

        console.log("SadiqFoundryDemo deployed at:", address(demo));
        console.log("Initial number:", demo.getNumber());
    }
}
